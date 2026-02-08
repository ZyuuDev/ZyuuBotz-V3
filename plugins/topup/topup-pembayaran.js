import { createQris } from "../../lib/midtrans.js"
import { getProduk, orderProduk } from "../../lib/digiflazz.js"
import { Mutex } from "async-mutex"
import fs from "fs"
import { notifyOwner, addTransactionHistory, getCaption, imageTransaksi, parseValidInteger, sanitizePath, generateRefID, formattedDate } from "../../lib/autoScedule.js"
import Panel from "../../lib/panel.js"
import { delay, isNumber, generateRandom, toRupiah, wish, capitalize } from "../../lib/func.js"

const panel = new Panel()

let panelPrice = []
try {
  panelPrice = JSON.parse(fs.readFileSync("./json/panelPrice.json", "utf-8"))
} catch (error) {
  console.error("Error loading panelPrice.json:", error)
}

const MILLISECONDS_PER_DAY = 86400000
const TRANSACTION_TIMEOUT = 15 * 60 * 1000
const MAX_POLLING_ATTEMPTS = 60
const POLL_INTERVAL = 5000

const TRANSACTION_STATUS = {
  PENDING: "Pending",
  SUCCESS: "Sukses",
  FAILED: "Gagal",
}

const PRODUCT_TYPES = {
  PANEL: /panel/i,
  LIMIT: /limitjb/i,
  PANELPPJ: /panelppj/i,
  PREMIUMPPJ: /premiumppj/i,
  SEWAPPJ: /sewappj/i,
  PREMIUM: /prem/i,
  DONATION: /donasi/i,
  DEPOSIT: /deposit/i,
}

const transactionMutex = new Mutex()

async function processQrisPayment(m, conn, usedPrefix, command, code, number, harga, produk, cancel, senderKey) {
  if (!conn.pembayaran) conn.pembayaran = {}

  if (cancel) {
    if (typeof conn.pembayaran[senderKey] === "undefined") {
      return m.reply("Kamu Tidak Mempunyai Transaksi Yang Berjalan!")
    }

    await m.reply("Berhasil Menghapus Transaksi!")
    await conn.sendMessage(m.chat, { delete: conn.pembayaran[senderKey].key })
    clearTimeout(conn.pembayaran[senderKey].expired)
    delete conn.pembayaran[senderKey]
    return
  }

  if (typeof conn.pembayaran[senderKey] !== "undefined") {
    return m.reply("Kamu Masih Mempunyai Transaksi Yang Berjalan!")
  }

  try {
    let item = null
    let finalHarga = 0

    if (!PRODUCT_TYPES.PREMIUM.test(code) && !PRODUCT_TYPES.SEWAPPJ.test(code) && !PRODUCT_TYPES.LIMIT.test(code) && !PRODUCT_TYPES.PANEL.test(code)) {
      item = await getProduk(code)

      if (!item || (!item.buyer_product_status && !item.seller_product_status)) {
        return m.reply("Status item ini Tidak Ready!")
      }

      finalHarga = Number(item.price)
    } else {
      finalHarga = Number(harga)
    }

    if (!isNumber(finalHarga) || finalHarga <= 0) {
      return m.reply("Harga tidak valid!")
    }

    const refID = generateRefID()
    const qris = await createQris(finalHarga, refID)

    if (!qris || !qris.actions || !qris.actions[0]) {
      return m.reply("Gagal membuat QRIS, silakan coba lagi!")
    }

    const caption = ["*TRANSAKSI TELAH DIBUAT*", "", `Produk : ${produk}`, `Harga : Rp ${toRupiah(finalHarga)}`, `Dibuat : ${formattedDate(Date.now())}`, `Expired : 15 Menit`, "", `_Silahkan Scan QRIS di atas dengan nominal *Rp.${toRupiah(finalHarga)}* yang telah ditentukan! Jika sudah, transaksi akan otomatis selesai._`, "", `_*Note :* Tidak boleh melebihi atau kurang dari nominal tersebut, karena transaksi dicek oleh BOT!_`].join("\n").trim()

    const sent = await conn.textOptions(m.chat, caption, qris.actions[0].url, [[`${usedPrefix + command} ${code}|${number || ""}|${finalHarga}|${produk}|qris|cancel`, "Cancel"]], m)

    conn.pembayaran[senderKey] = {
      key: sent.key,
      chat: m.chat,
      type: "qris",
      refID,
      code,
      produk,
      harga: finalHarga,
      number: number || senderKey.split("@")[0],
      time: Date.now(),
      expired: setTimeout(async () => {
        try {
          await m.reply("Transaksi telah Expired!")
          await conn.sendMessage(m.chat, { delete: sent.key })
          delete conn.pembayaran[senderKey]
        } catch (error) {
          console.error("Error handling expired transaction:", error)
        }
      }, TRANSACTION_TIMEOUT),
    }

    if (!global.db.data.bots.transaksi) throw new Error("transaksi not found")

    global.db.data.bots.transaksi[refID] = {
      status: qris.transaction_status,
    }
  } catch (error) {
    console.error("Error processing QRIS payment:", error)
    await m.reply("Terjadi kesalahan saat membuat transaksi. Silakan coba lagi!")
  }
}

async function processLimitPurchase(m, conn, user, name, code, refID, produk, harga, senderKey) {
  const limit = parseValidInteger(code.replace("limitjb", ""), 1, 100)

  if (limit === null) {
    return m.reply("Limit harus antara 1 dan 100")
  }

  const caption = getCaption(TRANSACTION_STATUS.SUCCESS, refID, produk, harga, user.deposit, "")
  const image = imageTransaksi(TRANSACTION_STATUS.SUCCESS)

  await conn.adReply(m.chat, caption, `Halo ${name}, ${wish()}`, global.config.watermark, image, global.config.website, null)

  user.limitjb = (user.limitjb || 0) + limit
  user.deposit -= harga
  addTransactionHistory(senderKey, true, refID, harga, produk)

  await delay(1000)

  await notifyOwner(conn, TRANSACTION_STATUS.SUCCESS, produk, harga)
}

async function processPanelPPJ(m, conn, user, name, code, refID, produk, harga, senderKey) {
  const bot = global.db.data.bots

  const panelId = parseValidInteger(code.replace("panelppj", ""), 1, 999)

  const panelData = bot.panel.find((p) => p.id == panelId)
  if (!panelData) {
    throw new Error("Panel data not found")
  }

  const caption = getCaption(TRANSACTION_STATUS.SUCCESS, refID, produk, harga, user.deposit, "")
  const image = imageTransaksi(TRANSACTION_STATUS.SUCCESS)

  await conn.adReply(m.chat, caption, `Halo ${name}, ${wish()}`, global.config.watermark, image, global.config.website, null)

  const jumlahHari = MILLISECONDS_PER_DAY * 30
  const now = Date.now()
  const currentExpired = panelData.expired || 0

  panelData.expired = now < currentExpired ? currentExpired + jumlahHari : now + jumlahHari

  user.deposit -= harga

  addTransactionHistory(senderKey, true, refID, harga, produk)

  await delay(1000)

  await notifyOwner(conn, TRANSACTION_STATUS.SUCCESS, produk, harga)
}

async function processPremiumPPJ(m, conn, user, name, code, refID, produk, harga, senderKey) {
  const userData = global.db.data.users[senderKey]
  if (!userData) {
    return m.reply("Data grup tidak ditemukan!")
  }

  const hari = parseValidInteger(code.replace("premiumppj", ""), 1, 365)
  if (hari === null) {
    return m.reply("Jumlah hari tidak valid (1-365)")
  }

  const caption = getCaption(TRANSACTION_STATUS.SUCCESS, refID, produk, harga, user.deposit, "")
  const image = imageTransaksi(TRANSACTION_STATUS.SUCCESS)

  await conn.adReply(m.chat, caption, `Halo ${name}, ${wish()}`, global.config.watermark, image, global.config.website, null)

  const jumlahHari = MILLISECONDS_PER_DAY * hari
  const now = Date.now()
  userData.premiumTime = now < userData.premiumTime ? userData.premiumTime + jumlahHari : now + jumlahHari

  user.deposit -= harga
  addTransactionHistory(senderKey, true, refID, harga, produk)

  await delay(1000)

  await notifyOwner(conn, TRANSACTION_STATUS.SUCCESS, produk, harga)
}

async function processSewaPPJ(m, conn, user, name, code, refID, produk, harga, senderKey) {
  const groupData = global.db.data.chats[m.chat]
  if (!groupData) {
    return m.reply("Data grup tidak ditemukan!")
  }

  const hari = parseValidInteger(code.replace("sewappj", ""), 1, 365)
  if (hari === null) {
    return m.reply("Jumlah hari tidak valid (1-365)")
  }

  const caption = getCaption(TRANSACTION_STATUS.SUCCESS, refID, produk, harga, user.deposit, "")
  const image = imageTransaksi(TRANSACTION_STATUS.SUCCESS)

  await conn.adReply(m.chat, caption, `Halo ${name}, ${wish()}`, global.config.watermark, image, global.config.website, null)

  const jumlahHari = MILLISECONDS_PER_DAY * hari
  const now = Date.now()
  groupData.expired = now < groupData.expired ? groupData.expired + jumlahHari : now + jumlahHari

  user.deposit -= harga
  addTransactionHistory(senderKey, true, refID, harga, produk)

  await delay(1000)

  await notifyOwner(conn, TRANSACTION_STATUS.SUCCESS, produk, harga)
}

async function processPremiumPurchase(m, conn, user, name, code, refID, produk, harga, senderKey) {
  const hari = parseValidInteger(code.replace("prem", ""), 1, 365)
  if (hari === null) {
    return m.reply("Jumlah hari tidak valid (1-365)")
  }

  const caption = getCaption(TRANSACTION_STATUS.SUCCESS, refID, produk, harga, user.deposit, "")
  const image = imageTransaksi(TRANSACTION_STATUS.SUCCESS)

  await conn.adReply(m.chat, caption, `Halo ${name}, ${wish()}`, global.config.watermark, image, global.config.website, null)

  const jumlahHari = MILLISECONDS_PER_DAY * hari
  const now = Date.now()
  user.premiumTime = now < user.premiumTime ? user.premiumTime + jumlahHari : now + jumlahHari
  user.premium = true

  user.deposit -= harga
  addTransactionHistory(senderKey, true, refID, harga, produk)

  const timers = user.premiumTime - now

  await delay(1000)

  await notifyOwner(conn, TRANSACTION_STATUS.SUCCESS, produk, harga)
}

async function processPanelPurchase(m, conn, user, name, code, refID, produk, harga, number, chatKey, expired, senderKey) {
  try {
    const panelCode = parseValidInteger(code.replace("panel", ""), 0, 999)
    if (panelCode === null) {
      return m.reply("Kode panel tidak valid!")
    }

    const panelData = panelPrice.find((v) => v.index === panelCode)
    if (!panelData) {
      return m.reply("Paket panel tidak tersedia!")
    }

    const expiredPanel = Date.now() + 30 * MILLISECONDS_PER_DAY
    const randomCode = generateRandom(4, "alphanumeric")
    const randomPassword = generateRandom(8, "alphanumeric")

    const panelUser = await panel.createUser({
      email: "user-" + randomCode + "@ryhar.my.id",
      username: "user-" + randomCode,
      first_name: "User-" + randomCode,
      last_name: "Panel",
      password: randomPassword,
      language: "en",
      root_admin: false,
    })

    if (!panelUser?.attributes?.id) throw new Error("Failed to create panel user")

    if (!global.db.data.bots.panel) throw new Error("Panel data not found")

    const egg = await panel.getEggDetails()
    const allocation = await panel.getAvailableAllocations()

    const serverData = await panel.createServer({
      name: panelData.title,
      user: panelUser.attributes.id,
      egg: egg.id,
      docker_image: egg.docker_image,
      startup: egg.startup,
      environment: egg.environment,
      limits: {
        memory: panelData.ram * 1024,
        swap: 0,
        disk: panelData.disk * 1024,
        io: 500,
        cpu: panelData.cpu,
        oom_disabled: false,
      },
      feature_limits: {
        databases: 1,
        allocations: 1,
        backups: 1,
      },
      allocation: { default: allocation },
    })

    if (!serverData?.attributes.id) throw new Error("Failed to create panel server")

    global.db.data.bots.panel.push({
      id: panelUser.attributes.id,
      username: panelUser.attributes.username,
      password: randomPassword,
      email: panelUser.attributes.email,
      owner: senderKey,
      serverId: serverData.attributes.id,
      serverName: panelData.title,
      created: Date.now(),
      expired: expiredPanel,
    })

    const caption = getCaption(TRANSACTION_STATUS.SUCCESS, refID, produk, harga, user.deposit, "")
    const image = imageTransaksi(TRANSACTION_STATUS.SUCCESS)

    await conn.adReply(m.chat, caption, `Halo ${name}, ${wish()}`, global.config.watermark, image, global.config.website, null)

    if (chatKey) {
      conn.sendMessage(m.chat, { delete: chatKey })
    }

    if (m.isGroup) {
      await delay(1000)
      await conn.reply(m.chat, `Panel berhasil dibuat, cek private chat.`)
    }

    await conn.reply(number + "@s.whatsapp.net", ["*Panel Account Berhasil Dibuat*", "", `*Username :* ${panelUser.attributes.username}`, `*Password :* ${randomPassword}`, "", `*Link Panel :*`, process.env.PANEL_API_URL, "", "_kalau mengalami kendala dalam menggunakan panel, hubungi owner, ketik *#owner*_", "*C O M A N D*", "_Cek list panel kamu: *#panelku*_", "_Ganti username panel: *#panel-username*_", "_Ganti password panel: *#panel-password*_", "_Ganti nama server panel: *#panel-server*_", "_Ganti email panel: *#panel-email*_"].join("\n"))

    await delay(1000)

    user.deposit -= harga
    addTransactionHistory(senderKey, true, refID, harga, produk)
    await notifyOwner(conn, TRANSACTION_STATUS.SUCCESS, produk, harga)

    if (expired) {
      clearTimeout(expired)
    }
  } catch (error) {
    console.error("Error in processPanelPurchase:", error)

    await m.reply("Terjadi kesalahan saat membuat panel!\n" + `RefID: ${refID}\n` + "Saldo akan dikembalikan. Silahkan hubungi admin!")

    addTransactionHistory(senderKey, false, refID, harga, "refund")

    await delay(1000)

    await notifyOwner(conn, TRANSACTION_STATUS.FAILED, produk, harga)
  }
}

async function processDonationOrDeposit(m, conn, user, name, type, refID, harga, senderKey) {
  const caption = ["*TRANSAKSI SUKSES!*", "", `Nominal : Rp.${toRupiah(harga)}`, `Type : ${capitalize(type)}`, `${capitalize(type)} : +Rp ${toRupiah(harga)}`, `${capitalize(type)} Sekarang : Rp ${toRupiah((user[type] || 0) + harga)}`, `Waktu Penyelesaian : ${formattedDate(Date.now())}`, "", `_Terimakasih Sudah ${type === "donasi" ? "Berdonasi" : "Mendeposit"} Ke *${conn.user.name}* Dan Terimakasih Atas Kepercayaan-Nya!_`].join("\n").trim()

  const imagePath = sanitizePath(`./media/${type}.jpg`)
  const image = fs.readFileSync(imagePath)

  await conn.adReply(m.chat, caption, `Halo ${name}, ${wish()}`, global.config.watermark, image, global.config.website, null)

  user[type] = (user[type] || 0) + harga
  addTransactionHistory(senderKey, true, refID, harga, type)

  await delay(1000)

  await notifyOwner(conn, TRANSACTION_STATUS.SUCCESS, type, harga)
}

async function processDigitalOrder(m, conn, user, name, code, refID, number, item, senderKey, harga) {
  let attempts = 0

  try {
    const orderResult = await orderProduk(code, refID, number)
    let status = orderResult.data.status
    const sn = orderResult.data.sn || ""

    if (!Object.values(TRANSACTION_STATUS).some((s) => new RegExp(s, "i").test(status))) {
      const image = imageTransaksi(status)
      const caption = getCaption(status, refID, item.product_name, harga, user.deposit, sn)

      await conn.adReply(m.chat, caption, `Halo ${name}, ${wish()}`, global.config.watermark, image, global.config.website, m)

      addTransactionHistory(senderKey, false, refID, harga, "refund")
      return
    }

    if (status === TRANSACTION_STATUS.SUCCESS) {
      const image = imageTransaksi(status)
      const caption = getCaption(status, refID, item.product_name, harga, user.deposit, sn)

      await conn.adReply(m.chat, caption, `Halo ${name}, ${wish()}`, global.config.watermark, image, global.config.website, m)

      user.deposit -= harga
      addTransactionHistory(senderKey, true, refID, harga, item.product_name)

      await delay(1000)

      await notifyOwner(conn, TRANSACTION_STATUS.SUCCESS, item.product_name, harga)
      return
    }

    if (status === TRANSACTION_STATUS.FAILED) {
      const image = imageTransaksi(status)
      const caption = getCaption(status, refID, item.product_name, harga, user.deposit, sn)

      await conn.adReply(m.chat, caption, `Halo ${name}, ${wish()}`, global.config.watermark, image, global.config.website, m)

      addTransactionHistory(senderKey, false, refID, harga, "refund")
      return
    }

    if (status === TRANSACTION_STATUS.PENDING) {
      const image = imageTransaksi(status)
      const caption = getCaption(status, refID, item.product_name, harga, user.deposit, sn)

      await conn.adReply(m.chat, caption, `Halo ${name}, ${wish()}`, global.config.watermark, image, global.config.website, m)
    }

    while (status === TRANSACTION_STATUS.PENDING && attempts < MAX_POLLING_ATTEMPTS) {
      await delay(POLL_INTERVAL)
      attempts++

      const pollResult = await orderProduk(code, refID, number)
      status = pollResult.data.status
      const newSn = pollResult.data.sn || ""

      if (status === TRANSACTION_STATUS.SUCCESS) {
        const image = imageTransaksi(status)
        const caption = getCaption(status, refID, item.product_name, harga, user.deposit, newSn)

        await conn.adReply(m.chat, caption, `Halo ${name}, ${wish()}`, global.config.watermark, image, global.config.website, m)

        user.deposit -= harga
        addTransactionHistory(senderKey, true, refID, harga, item.product_name)

        await delay(1000)

        await notifyOwner(conn, TRANSACTION_STATUS.SUCCESS, item.product_name, harga)
        break
      }

      if (status === TRANSACTION_STATUS.FAILED) {
        const image = imageTransaksi(status)
        const caption = getCaption(status, refID, item.product_name, harga, user.deposit, newSn)

        await conn.adReply(m.chat, caption, `Halo ${name}, ${wish()}`, global.config.watermark, image, global.config.website, m)

        addTransactionHistory(senderKey, false, refID, harga, "refund")
        break
      }
    }

    if (attempts >= MAX_POLLING_ATTEMPTS && status === TRANSACTION_STATUS.PENDING) {
      await m.reply(`⚠️ Transaksi timeout setelah ${(MAX_POLLING_ATTEMPTS * POLL_INTERVAL) / 1000} detik.\n` + `RefID: ${refID}\n` + `Silakan hubungi admin untuk pengecekan manual.`)

      await delay(1000)

      await notifyOwner(conn, "Timeout", item.product_name, harga)
    }
  } catch (error) {
    console.error("Error in processDigitalOrder:", error)
    await m.reply("Terjadi kesalahan saat memproses transaksi. Silakan hubungi admin!")

    await delay(1000)

    await notifyOwner(conn, "Error", item.product_name, harga)
  }
}

async function processDepositPayment(m, conn, usedPrefix, senderKey, code, number, harga, produk) {
  const release = await transactionMutex.acquire()

  try {
    const user = global.db.data.users[senderKey]
    if (!user) {
      return m.reply("User data tidak ditemukan!")
    }

    const refID = generateRefID()
    let item = null
    let finalHarga = 0

    if (!PRODUCT_TYPES.PREMIUM.test(code) && !PRODUCT_TYPES.SEWAPPJ.test(code) && !PRODUCT_TYPES.LIMIT.test(code) && !PRODUCT_TYPES.PANEL.test(code)) {
      item = await getProduk(code)

      if (!item || (!item.buyer_product_status && !item.seller_product_status)) {
        return m.reply("Status item ini Tidak Ready!")
      }

      finalHarga = Number(item.price)
    } else {
      finalHarga = Number(harga)
    }

    if (!isNumber(finalHarga) || finalHarga <= 0) {
      return m.reply("Harga tidak valid!")
    }

    if (!isNumber(user.deposit) || user.deposit < finalHarga) {
      return m.reply(`Saldo Deposit kamu tidak mencukupi untuk membeli ini!\n` + `Saldo: Rp ${toRupiah(user.deposit || 0)}\n` + `Harga: Rp ${toRupiah(finalHarga)}\n\n` + `Silahkan deposit dahulu menggunakan command *${usedPrefix}deposit*`)
    }

    const name = user.registered ? user.name : m.name

    if (PRODUCT_TYPES.PANELPPJ.test(code)) {
      await processPanelPPJ(m, conn, user, name, code, refID, produk, finalHarga, senderKey)
    } else if (PRODUCT_TYPES.PREMIUMPPJ.test(code)) {
      await processPremiumPPJ(m, conn, user, name, code, refID, produk, finalHarga, senderKey)
    } else if (PRODUCT_TYPES.PANEL.test(code)) {
      await processPanelPurchase(m, conn, user, name, code, refID, produk, finalHarga, number, null, null, senderKey)
    } else if (PRODUCT_TYPES.LIMIT.test(code)) {
      await processLimitPurchase(m, conn, user, name, code, refID, produk, finalHarga, senderKey)
    } else if (PRODUCT_TYPES.SEWAPPJ.test(code)) {
      await processSewaPPJ(m, conn, user, name, code, refID, produk, finalHarga, senderKey)
    } else if (PRODUCT_TYPES.PREMIUM.test(code)) {
      await processPremiumPurchase(m, conn, user, name, code, refID, produk, finalHarga, senderKey)
    } else if (PRODUCT_TYPES.DONATION.test(code) || PRODUCT_TYPES.DEPOSIT.test(code)) {
      const type = PRODUCT_TYPES.DONATION.test(code) ? "donasi" : "deposit"
      await processDonationOrDeposit(m, conn, user, name, type, refID, finalHarga, senderKey)
    } else if (item) {
      await processDigitalOrder(m, conn, user, name, code, refID, number, item, senderKey, finalHarga)
    } else {
      return m.reply("Jenis transaksi tidak dikenali!")
    }
  } catch (error) {
    console.error("Error processing deposit payment:", error)
    await m.reply("Terjadi kesalahan saat memproses transaksi. Silakan coba lagi!")
  } finally {
    release()
  }
}

let handler = async (m, { senderKey, conn, usedPrefix, command, text }) => {
  if (!text) {
    return m.reply(`Format salah!\n\n` + `Contoh: ${usedPrefix + command} code|number|harga|produk|payment`)
  }

  let [code, number, harga, produk, payment, cancel] = text.split("|")

  if (!code || !produk) {
    return m.reply("Code dan produk harus diisi!")
  }

  switch (payment) {
    case "qris":
      await processQrisPayment(m, conn, usedPrefix, command, code, number.split("@")[0], harga, produk, cancel, senderKey)
      break

    case "deposit":
      await processDepositPayment(m, conn, usedPrefix, senderKey, code, number.split("@")[0], harga, produk)
      break

    default:
      await conn.textList(
        m.chat,
        `Silahkan Pilih Metode Pembayaran Kamu!`,
        false,
        [
          [`${usedPrefix + command} ${code}|${number || ""}|${harga || ""}|${produk}|qris`, "1", "QRIS"],
          [`${usedPrefix + command} ${code}|${number || ""}|${harga || ""}|${produk}|deposit`, "2", "Deposit"],
        ],
        m,
      )
  }
}

handler.command = /(pembayaran)/i

export default handler
