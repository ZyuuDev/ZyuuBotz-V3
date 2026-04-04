import moment from "moment-timezone"
import fs from "fs"
import path from "path"
import { Mutex } from "async-mutex"
import { delay, isNumber, wish, toRupiah, generateRandom, capitalize } from "./func.js"
import { orderProduk, getProduk } from "./digiflazz.js"
import Panel from "./panel.js"
import { createQris } from "./midtrans.js"

const TIMEZONE = process.env.TIMEZONE
const MILLISECONDS_PER_DAY = process.env.MILLISECONDS_PER_DAY
const MAX_RETRY_ATTEMPTS = 60
const TRANSACTION_TIMEOUT = 15 * 60 * 1000

export const PRODUCT_TYPES = {
  PANEL: /panel/i,
  LIMIT: /limitjb/i,
  PANELPPJ: /panelppj/i,
  PREMIUMPPJ: /premiumppj/i,
  SEWAPPJ: /sewappj/i,
  PREMIUM: /prem/i,
  DONATION: /donasi/i,
  DEPOSIT: /deposit/i,
}

export const TRANSACTION_STATUS = {
  PENDING: "Pending",
  SUCCESS: "Sukses",
  FAILED: "Gagal",
}

export const panel = new Panel()
export let panelPrice = []

try {
  panelPrice = JSON.parse(fs.readFileSync("./json/panelPrice.json", "utf-8"))
} catch (error) {
  console.error("Error loading panelPrice.json:", error)
}

export const databaseMutex = new Mutex()
const transactionMutex = new Mutex()

export const generateRefID = () => {
  return "ry-" + Math.random().toString(36).substr(2, 9) + Date.now().toString(36)
}

export const formattedDate = (ms) => {
  if (!isNumber(ms)) return moment().tz(TIMEZONE).format("DD/MM/YYYY")
  return moment(ms).tz(TIMEZONE).format("DD/MM/YYYY")
}

export const sanitizePath = (filePath) => {
  return path.normalize(filePath).replace(/^(\.\.(\/|\\|$))+/, "")
}

export const parseValidInteger = (value, min = 0, max = Infinity) => {
  const parsed = parseInt(value, 10)
  if (isNaN(parsed) || !Number.isInteger(parsed) || parsed < min || parsed > max) {
    return null
  }
  return parsed
}

export const getTransactionImage = (status) => {
  const images = {
    [TRANSACTION_STATUS.PENDING]: "pembayaran_diproses.png",
    [TRANSACTION_STATUS.SUCCESS]: "pembayaran_berhasil.png",
    [TRANSACTION_STATUS.FAILED]: "pembayaran_gagal.png",
  }

  try {
    const imagePath = sanitizePath(`./media/${images[status]}`)
    return fs.readFileSync(imagePath)
  } catch (error) {
    console.error(`Error reading transaction image for status ${status}:`, error)
    return Buffer.from("")
  }
}

export const getTransactionCaption = (status, refID, produk, harga, sn = null) => {
  const descriptions = {
    [TRANSACTION_STATUS.PENDING]: "",
    [TRANSACTION_STATUS.SUCCESS]: "_Silahkan Cek Akun Anda, Jika Belum Masuk Hubungi Owner._",
    [TRANSACTION_STATUS.FAILED]: "_Mohon Maaf, Saldo Anda Sudah Di-Convert Menjadi Saldo Deposit, Silahkan Ulangi Transaksi Atau Hubungi Owner._",
  }

  const parts = [`*TRANSAKSI ${status.toUpperCase()}!*`, "", `RefID : ${refID}`]

  if (sn) parts.push(`SN : *${sn}*`)

  parts.push(`Pembelian : ${produk}`, `Harga : Rp ${toRupiah(harga)}`)

  if (status === TRANSACTION_STATUS.FAILED) {
    parts.push(`Saldo : + Rp ${toRupiah(harga)}`)
  }

  parts.push(`Status : ${status}`, `Waktu : ${formattedDate(Date.now())}`, "", `_Pembelian ${produk} ${status}!_ ${descriptions[status]}`)

  return parts.join("\n").trim()
}

export const notifyOwner = async (conn, status, produk, harga) => {
  try {
    const owner = global.config.owner[0][0] + "@s.whatsapp.net"
    const message = [`✔️ Transaksi ${status}`, `📛 *Produk:* ${produk}`, `🪙 *Harga:* Rp ${toRupiah(harga)}`].join("\n")

    await conn.reply(owner, message, null)
  } catch (error) {
    console.error("Error notifying owner:", error)
  }
}

export const handleTransactionError = async (error, conn, user, refID, harga, expired) => {
  console.error("Transaction error:", error)

  try {
    const release = await databaseMutex.acquire()
    try {
      global.db.data.users[user].deposit += harga
      global.db.data.users[user].historyTrx.push({
        status: false,
        trxId: refID,
        nominal: harga,
        type: "refund",
        time: Date.now(),
      })
    } finally {
      if (expired) clearTimeout(expired)
      delete conn.pembayaran[user]
      release()
    }

    await delay(1000)

    await notifyOwner(conn, "Error", "System Refund", harga)
  } catch (refundError) {
    console.error("Error handling transaction error:", refundError)
  }
}

export const addTransactionHistory = async (user, status, trxId, nominal, type) => {
  const release = await databaseMutex.acquire()
  try {
    if (!global.db.data.users[user]?.historyTrx) throw new Error("User history not found")

    global.db.data.users[user].historyTrx.push({
      status,
      trxId,
      nominal,
      type,
      time: Date.now(),
    })
  } finally {
    release()
  }
}

export const processPanelPurchase = async (conn, user, name, chat, code, number, refID, produk, harga, chatKey, expired) => {
  try {
    let existingAccountId = null
    let panelCodeStr = code.replace(/^panel/i, "")

    if (panelCodeStr.includes("_a")) {
      const [indexPart, accountPart] = panelCodeStr.split("_a")
      panelCodeStr = indexPart
      existingAccountId = parseValidInteger(accountPart, 1)
    }

    const panelCode = parseValidInteger(panelCodeStr, 0, 999)
    if (panelCode === null) {
      await conn.reply(chat, "Kode panel tidak valid!")
      return
    }

    const panelData = panelPrice.find((v) => v.index === panelCode)
    if (!panelData) {
      await conn.reply(chat, "Paket Tidak Tersedia!")
      return
    }

    const expiredPanel = Date.now() + 30 * MILLISECONDS_PER_DAY
    let panelUser
    let randomPassword = null
    let existingAccount = null

    if (existingAccountId) {
      const ownerJid = number + "@s.whatsapp.net"
      existingAccount = (global.db.data.bots.panel || []).find(
        (account) => account.id == existingAccountId && account.owner === ownerJid
      )
      if (!existingAccount) {
        throw new Error("Akun panel tidak ditemukan atau bukan milik kamu!")
      }

      const userDetails = await panel.getUserDetails(existingAccountId)
      if (!userDetails?.attributes?.id) {
        throw new Error("Akun panel tidak ditemukan di server!")
      }
      panelUser = userDetails
      randomPassword = existingAccount.password
    } else {
      const randomCode = generateRandom(4, "alphanumeric")
      randomPassword = generateRandom(8, "alphanumeric")

      panelUser = await panel.createUser({
        email: "user-" + randomCode + "@ryhar.my.id",
        username: "user-" + randomCode,
        first_name: "User-" + randomCode,
        last_name: "Panel",
        password: randomPassword,
        language: "en",
        root_admin: false,
      })
    }

    if (!panelUser?.attributes?.id) throw new Error("Failed to create/find panel user")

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

    if (!global.db.data.bots.panel) throw new Error("Panel data not found")

    const newServer = {
      serverId: serverData.attributes.id,
      serverName: panelData.title,
      created: Date.now(),
      expired: expiredPanel,
      reminder: false,
    }

    if (existingAccount) {
      existingAccount.servers.push(newServer)
    } else {
      global.db.data.bots.panel.push({
        id: panelUser.attributes.id,
        username: panelUser.attributes.username,
        password: randomPassword,
        email: panelUser.attributes.email,
        owner: number + "@s.whatsapp.net",
        servers: [newServer],
      })
    }

    const caption = getTransactionCaption(TRANSACTION_STATUS.SUCCESS, refID, produk, harga, "")
    const image = getTransactionImage(TRANSACTION_STATUS.SUCCESS)

    await conn.adReply(chat, caption, `Halo ${name}, ${wish()}`, global.config.watermark, image, global.config.website, null)
    conn.sendMessage(chat, { delete: chatKey })

    if (chat.endsWith("@g.us")) {
      await delay(1000)
      await conn.reply(chat, `Panel berhasil dibuat, cek private chat.`)
    }

    await delay(1000)

    if (existingAccount) {
      await conn.reply(number + "@s.whatsapp.net", ["*Server Baru Berhasil Ditambahkan!*", "", `*Akun :* ${panelUser.attributes.username}`, `*Password :* ${randomPassword}`, `*Server Baru :* ${panelData.title}`, "", `*Link Panel :*`, process.env.PANEL_API_URL, "", "_Server baru telah ditambahkan ke akun panel kamu yang sudah ada._", "_kalau mengalami kendala dalam menggunakan panel, hubungi owner, ketik *#owner*_"].join("\n"))
    } else {
      await conn.reply(number + "@s.whatsapp.net", ["*Panel Account Berhasil Dibuat*", "", `*Username :* ${panelUser.attributes.username}`, `*Password :* ${randomPassword}`, "", `*Link Panel :*`, process.env.PANEL_API_URL, "", "_kalau mengalami kendala dalam menggunakan panel, hubungi owner, ketik *#owner*_", "*C O M A N D*", "_Cek list panel kamu: *#panelku*_", "_Ganti username panel: *#panel-username*_", "_Ganti password panel: *#panel-password*_", "_Ganti nama server panel: *#panel-server*_", "_Ganti email panel: *#panel-email*_"].join("\n"))
    }

    await delay(1000)

    await notifyOwner(conn, "Berhasil", produk, harga)
    await addTransactionHistory(user, true, refID, harga, produk)

    if (expired) clearTimeout(expired)
    delete conn.pembayaran[user]
  } catch (error) {
    console.error("Error in processPanelPurchase:", error)
    await handleTransactionError(error, conn, user, refID, harga, expired)
  }
}

export const processDigitalOrder = async (conn, user, name, chat, code, refID, produk, harga, number, chatKey, expired) => {
  let attempts = 0

  try {
    const orderResult = await orderProduk(code, refID, number)
    let status = orderResult.data.status

    if (global.db.data.bots.refID[refID]) {
      console.log(`RefID ${refID} already processed`)
      return
    }
    global.db.data.bots.refID[refID] = true

    if (!Object.values(TRANSACTION_STATUS).some((s) => new RegExp(s, "i").test(status))) {
      const caption = getTransactionCaption(status, refID, produk, harga, orderResult.data.sn)
      const image = getTransactionImage(status)

      await conn.adReply(chat, caption, `Halo ${name}, ${wish()}`, global.config.watermark, image, global.config.website, null)

      await addTransactionHistory(user, false, refID, harga, "refund")

      const release = await databaseMutex.acquire()
      try {
        global.db.data.users[user].deposit += harga
      } finally {
        release()
      }

      conn.sendMessage(chat, { delete: chatKey })

      await delay(1000)

      await notifyOwner(conn, status, produk, harga)

      clearTimeout(expired)
      delete conn.pembayaran[user]
      return
    }

    if (status === TRANSACTION_STATUS.PENDING) {
      const caption = getTransactionCaption(TRANSACTION_STATUS.PENDING, refID, produk, harga, orderResult.data.sn)
      const image = getTransactionImage(TRANSACTION_STATUS.PENDING)

      await conn.adReply(chat, caption, `Halo ${name}, ${wish()}`, global.config.watermark, image, global.config.website, null)
    }

    while (status === TRANSACTION_STATUS.PENDING && attempts < MAX_RETRY_ATTEMPTS) {
      await delay(5000)
      attempts++

      const updateResult = await orderProduk(code, refID, number)
      status = updateResult.data.status

      if (status === TRANSACTION_STATUS.SUCCESS || status === TRANSACTION_STATUS.FAILED) {
        const caption = getTransactionCaption(status, refID, produk, harga, updateResult.data.sn)
        const image = getTransactionImage(status)

        await conn.adReply(chat, caption, `Halo ${name}, ${wish()}`, global.config.watermark, image, global.config.website, null)

        if (status === TRANSACTION_STATUS.SUCCESS) {
          await addTransactionHistory(user, true, refID, harga, produk)
        } else {
          await addTransactionHistory(user, false, refID, harga, "refund")

          const release = await databaseMutex.acquire()
          try {
            global.db.data.users[user].deposit += harga
          } finally {
            release()
          }
        }

        conn.sendMessage(chat, { delete: chatKey })

        await delay(1000)

        await notifyOwner(conn, status, produk, harga)

        clearTimeout(expired)
        delete conn.pembayaran[user]
        break
      }
    }

    if (attempts >= MAX_RETRY_ATTEMPTS && status === TRANSACTION_STATUS.PENDING) {
      await conn.reply(chat, `⚠️ Transaksi timeout setelah ${MAX_RETRY_ATTEMPTS * 5} detik. Silakan hubungi admin untuk pengecekan manual.\nRefID: ${refID}`, null)

      await delay(1000)
      await notifyOwner(conn, "Timeout", produk, harga)
    }
  } catch (error) {
    console.error("Error in processDigitalOrder:", error)
    await handleTransactionError(error, conn, user, refID, harga, expired)
  }
}

export const processLimitPurchase = async (conn, user, name, chat, code, refID, produk, harga, chatKey, expired) => {
  try {
    const limit = parseValidInteger(code.replace("limitjb", ""), 1, 100)

    if (limit === null) {
      await conn.reply(chat, "Limit harus antara 1 dan 100")
      return
    }

    const caption = getTransactionCaption(TRANSACTION_STATUS.SUCCESS, refID, produk, harga, "")
    const image = getTransactionImage(TRANSACTION_STATUS.SUCCESS)

    await conn.adReply(chat, caption, `Halo ${name}, ${wish()}`, global.config.watermark, image, global.config.website, null)
    conn.sendMessage(chat, { delete: chatKey })

    await delay(1000)

    await notifyOwner(conn, "Berhasil", produk, harga)

    const release = await databaseMutex.acquire()
    try {
      global.db.data.users[user].limitjb += limit
    } finally {
      release()
    }

    await addTransactionHistory(user, true, refID, harga, produk)

    clearTimeout(expired)
    delete conn.pembayaran[user]
  } catch (error) {
    console.error("Error in processLimitPurchase:", error)
    await handleTransactionError(error, conn, user, refID, harga, expired)
  }
}

export const processPanelPPJ = async (conn, user, name, chat, code, refID, produk, harga, number, chatKey, expired) => {
  try {
    const bot = global.db.data.bots

    const serverId = parseValidInteger(code.replace("panelppj", ""), 1)

    let serverEntry = null
    for (const account of bot.panel) {
      const server = (account.servers || []).find((s) => s.serverId == serverId)
      if (server) {
        serverEntry = server
        break
      }
    }

    if (!serverEntry) {
      throw new Error("Panel server not found")
    }

    const caption = getTransactionCaption(TRANSACTION_STATUS.SUCCESS, refID, produk, harga, "")
    const image = getTransactionImage(TRANSACTION_STATUS.SUCCESS)

    await conn.adReply(chat, caption, `Halo ${name}, ${wish()}`, global.config.watermark, image, global.config.website, null)

    conn.sendMessage(chat, { delete: chatKey })

    await delay(1000)

    await notifyOwner(conn, "Berhasil", produk, harga)

    const jumlahHari = MILLISECONDS_PER_DAY * 30
    const now = Date.now()
    const currentExpired = serverEntry.expired || 0

    serverEntry.expired = now < currentExpired ? currentExpired + jumlahHari : now + jumlahHari

    await addTransactionHistory(user, true, refID, harga, produk)

    if (expired) clearTimeout(expired)
    delete conn.pembayaran[user]
  } catch (error) {
    console.error("Error in processGroupExtension:", error)
    await handleTransactionError(error, conn, user, refID, harga, expired)
  }
}

export const processPremiumPPJ = async (conn, user, name, chat, code, refID, produk, harga, number, chatKey, expired) => {
  try {
    const userData = global.db.data.users[user]
    if (!userData) {
      throw new Error("Group data not found")
    }

    const hari = parseValidInteger(code.replace("premiumppj", ""), 1, 365)
    if (hari === null) {
      await conn.reply(chat, "Jumlah hari tidak valid (1-365)")
      return
    }

    const caption = getTransactionCaption(TRANSACTION_STATUS.SUCCESS, refID, produk, harga, "")
    const image = getTransactionImage(TRANSACTION_STATUS.SUCCESS)

    await conn.adReply(chat, caption, `Halo ${name}, ${wish()}`, global.config.watermark, image, global.config.website, null)
    conn.sendMessage(chat, { delete: chatKey })

    await delay(1000)

    await notifyOwner(conn, "Berhasil", produk, harga)

    const jumlahHari = MILLISECONDS_PER_DAY * hari
    const now = Date.now()
    userData.premiumTime = now < userData.premiumTime ? userData.premiumTime + jumlahHari : now + jumlahHari

    await addTransactionHistory(user, true, refID, harga, produk)

    if (expired) clearTimeout(expired)
    delete conn.pembayaran[user]
  } catch (error) {
    console.error("Error in processGroupExtension:", error)
    await handleTransactionError(error, conn, user, refID, harga, expired)
  }
}

export const processSewaPPJ = async (conn, user, name, chat, code, refID, produk, harga, number, chatKey, expired) => {
  try {
    const groupData = global.db.data.chats[number + "@g.us"]
    if (!groupData) {
      throw new Error("Group data not found")
    }

    const hari = parseValidInteger(code.replace("sewappj", ""), 1, 365)
    if (hari === null) {
      await conn.reply(chat, "Jumlah hari tidak valid (1-365)")
      return
    }

    const caption = getTransactionCaption(TRANSACTION_STATUS.SUCCESS, refID, produk, harga, "")
    const image = getTransactionImage(TRANSACTION_STATUS.SUCCESS)

    await conn.adReply(chat, caption, `Halo ${name}, ${wish()}`, global.config.watermark, image, global.config.website, null)
    conn.sendMessage(chat, { delete: chatKey })

    await delay(1000)

    await notifyOwner(conn, "Berhasil", produk, harga)

    const jumlahHari = MILLISECONDS_PER_DAY * hari
    const now = Date.now()
    groupData.expired = now < groupData.expired ? groupData.expired + jumlahHari : now + jumlahHari

    await addTransactionHistory(user, true, refID, harga, produk)

    if (expired) clearTimeout(expired)
    delete conn.pembayaran[user]
  } catch (error) {
    console.error("Error in processGroupExtension:", error)
    await handleTransactionError(error, conn, user, refID, harga, expired)
  }
}

export const processPremiumPurchase = async (conn, user, name, chat, code, refID, produk, harga, chatKey, expired, time) => {
  try {
    const hari = parseValidInteger(code.replace("prem", ""), 1, 365)
    if (hari === null) {
      await conn.reply(chat, "Jumlah hari tidak valid (1-365)")
      return
    }

    const caption = getTransactionCaption(TRANSACTION_STATUS.SUCCESS, refID, produk, harga, "")
    const image = getTransactionImage(TRANSACTION_STATUS.SUCCESS)

    await conn.adReply(chat, caption, `Halo ${name}, ${wish()}`, global.config.watermark, image, global.config.website, null)

    const jumlahHari = MILLISECONDS_PER_DAY * hari
    const now = Date.now()

    const release = await databaseMutex.acquire()
    try {
      const userData = global.db.data.users[user]
      userData.premiumTime = now < userData.premiumTime ? userData.premiumTime + jumlahHari : now + jumlahHari
      userData.premium = true
    } finally {
      release()
    }
    await delay(1000)
    await notifyOwner(conn, "Berhasil", produk, harga)
    await addTransactionHistory(user, true, refID, harga, produk)

    conn.sendMessage(chat, { delete: chatKey })
    if (expired) clearTimeout(expired)
    delete conn.pembayaran[user]
  } catch (error) {
    console.error("Error in processPremiumPurchase:", error)
    await handleTransactionError(error, conn, user, refID, harga, expired)
  }
}

export const processDonationOrDeposit = async (conn, user, name, chat, type, refID, harga, chatKey, expired, time) => {
  try {
    const release = await databaseMutex.acquire()
    let currentBalance = 0
    let newBalance = 0

    try {
      const userData = global.db.data.users[user]
      currentBalance = userData[type] || 0
      userData[type] = currentBalance + harga
      newBalance = userData[type]
    } finally {
      release()
    }

    const caption = ["*TRANSAKSI SUKSES!*", "", `Nominal : Rp.${toRupiah(harga)}`, `Type : ${capitalize(type)}`, `${capitalize(type)} : +Rp ${toRupiah(harga)}`, `${capitalize(type)} Sekarang : Rp ${toRupiah(newBalance)}`, `Waktu Penyelesaian : ${formattedDate(Date.now())}`, "", `_Terimakasih Sudah ${type === "donasi" ? "Berdonasi" : "Mendeposit"} Ke *${conn.user.name}* Dan Terimakasih Atas Kepercayaan-Nya!_`].join("\n")

    const imagePath = sanitizePath(`./media/${type}.jpg`)
    const image = fs.readFileSync(imagePath)

    await conn.adReply(chat, caption, `Halo ${name}, ${wish()}`, global.config.watermark, image, global.config.website, null)

    await addTransactionHistory(user, true, refID, harga, type)

    conn.sendMessage(chat, { delete: chatKey })
    await delay(1000)
    await notifyOwner(conn, "Berhasil", type, harga)

    if (expired) clearTimeout(expired)
    delete conn.pembayaran[user]
  } catch (error) {
    console.error("Error in processDonationOrDeposit:", error)
    await handleTransactionError(error, conn, user, refID, harga, expired)
  }
}

export const processQrisPayment = async(m, conn, usedPrefix, command, code, number, harga, produk, cancel, senderKey) => {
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

export const processDepositPayment = async (m, conn, usedPrefix, senderKey, code, number, harga, produk) => {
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

    if (PRODUCT_TYPES.DEPOSIT.test(code)) {
      return m.reply("Kamu tidak bisa membeli saldo deposit menggunakan saldo deposit!")
    }

    user.deposit -= finalHarga

    try {
      if (PRODUCT_TYPES.PANELPPJ.test(code)) {
        await processPanelPPJ(conn, senderKey, name, m.chat, code, refID, produk, finalHarga, number, null, null)
      } else if (PRODUCT_TYPES.PREMIUMPPJ.test(code)) {
        await processPremiumPPJ(conn, senderKey, name, m.chat, code, refID, produk, finalHarga, number, null, null)
      } else if (PRODUCT_TYPES.PANEL.test(code)) {
        await processPanelPurchase(conn, senderKey, name, m.chat, code, number, refID, produk, finalHarga, null, null)
      } else if (PRODUCT_TYPES.LIMIT.test(code)) {
        await processLimitPurchase(conn, senderKey, name, m.chat, code, refID, produk, finalHarga, null, null)
      } else if (PRODUCT_TYPES.SEWAPPJ.test(code)) {
        await processSewaPPJ(conn, senderKey, name, m.chat, code, refID, produk, finalHarga, number, null, null)
      } else if (PRODUCT_TYPES.PREMIUM.test(code)) {
        await processPremiumPurchase(conn, senderKey, name, m.chat, code, refID, produk, finalHarga, null, null, null)
      } else if (PRODUCT_TYPES.DONATION.test(code)) {
        const type = "donasi"
        await processDonationOrDeposit(conn, senderKey, name, m.chat, type, refID, finalHarga, null, null, null)
      } else if (item) {
        await processDigitalOrder(conn, senderKey, name, m.chat, code, refID, produk, finalHarga, number, null, null)
      } else {
        user.deposit += finalHarga
        return m.reply("Jenis transaksi tidak dikenali!")
      }
    } catch (err) {
      console.error("Error executing autoScedule function:", err)
    }
  } catch (error) {
    console.error("Error processing deposit payment:", error)
    await m.reply("Terjadi kesalahan saat memproses transaksi. Silakan coba lagi!")
  } finally {
    release()
  }
}
