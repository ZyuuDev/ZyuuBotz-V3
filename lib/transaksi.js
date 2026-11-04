import moment from "moment-timezone"
import fs from "fs"
import path from "path"
import { Mutex } from "async-mutex"
import { delay, isNumber, wish, toRupiah, capitalize } from "./func.js"
import { orderProduk, getProduk } from "./digiflazz.js"
import { createQris, cancelTransaction } from "./midtrans.js"
import { createServer, renewServer, getPackages } from "./panel.js"

const TIMEZONE = process.env.TIMEZONE || "Asia/Jakarta"
const MILLISECONDS_PER_DAY = Number(process.env.MILLISECONDS_PER_DAY) || 86400000
const MAX_RETRY_ATTEMPTS = 60
const TRANSACTION_TIMEOUT = 15 * 60 * 1000

export const PRODUCT_TYPES = {
  PANEL: /^panel_/i,
  PANELPPJ: /^panelppj_/i,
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
    [TRANSACTION_STATUS.SUCCESS]: "Silakan periksa akun Anda. Jika produk belum masuk, hubungi owner.",
    [TRANSACTION_STATUS.FAILED]: "Mohon maaf, saldo Anda telah dikembalikan menjadi Saldo Deposit. Silakan ulangi transaksi atau hubungi owner.",
  }

  const parts = [`*TRANSAKSI ${status.toUpperCase()}*`, "", `RefID : ${refID}`]

  if (sn) parts.push(`SN : *${sn}*`)

  parts.push(`Pembelian : ${produk}`, `Harga : Rp ${toRupiah(harga)}`)

  if (status === TRANSACTION_STATUS.FAILED) {
    parts.push(`Saldo : + Rp ${toRupiah(harga)}`)
  }

  parts.push(`Status : ${status}`, `Waktu : ${formattedDate(Date.now())}`, "", `Pembelian ${produk} ${status}. ${descriptions[status]}`)

  return parts.join("\n").trim()
}

export const notifyOwner = async (conn, status, produk, harga) => {
  try {
    const owner = global.config.owner[0][0] + "@s.whatsapp.net"
    const message = [`Transaksi: ${status}`, `Produk: ${produk}`, `Harga: Rp ${toRupiah(harga)}`].join("\n")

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
      if (conn?.pembayaran) delete conn.pembayaran[user]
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

const finalizeTransactionStatus = (refID, status = TRANSACTION_STATUS.SUCCESS) => {
  if (!global.db.data.bots.refID) global.db.data.bots.refID = {}
  global.db.data.bots.refID[refID] = true
  if (global.db.data.bots.transaksi?.[refID]) {
    global.db.data.bots.transaksi[refID].status = status
    global.db.data.bots.transaksi[refID].completedAt = Date.now()
  }
}

export const processDigitalOrder = async (conn, user, name, chat, code, refID, produk, harga, number, chatKey, expired) => {
  let attempts = 0

  if (!global.db.data.bots.refID) global.db.data.bots.refID = {}
  if (global.db.data.bots.refID[refID]) {
    console.log(`RefID ${refID} already processed`)
    return
  }
  global.db.data.bots.refID[refID] = true

  try {
    const orderResult = await orderProduk(code, refID, number)
    let status = orderResult.data.status

    if (!Object.values(TRANSACTION_STATUS).some((s) => new RegExp(s, "i").test(status))) {
      const caption = getTransactionCaption(status, refID, produk, harga, orderResult.data.sn)
      const image = getTransactionImage(status)

      await conn.adReply(chat, caption, `Halo ${name}, ${wish()}`, global.config.watermark, image, global.config.website, null)
      await addTransactionHistory(user, false, refID, harga, "refund")
      await refundUserDeposit(user, harga)

      if (chatKey) conn.sendMessage(chat, { delete: chatKey })
      await delay(1000)
      await notifyOwner(conn, status, produk, harga)

      if (expired) clearTimeout(expired)
      if (conn?.pembayaran) delete conn.pembayaran[user]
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
          finalizeTransactionStatus(refID, TRANSACTION_STATUS.SUCCESS)
          await addTransactionHistory(user, true, refID, harga, produk)
        } else {
          finalizeTransactionStatus(refID, TRANSACTION_STATUS.FAILED)
          await addTransactionHistory(user, false, refID, harga, "refund")
          await refundUserDeposit(user, harga)
        }

        if (chatKey) conn.sendMessage(chat, { delete: chatKey })
        await delay(1000)
        await notifyOwner(conn, status, produk, harga)

        if (expired) clearTimeout(expired)
        if (conn?.pembayaran) delete conn.pembayaran[user]
        break
      }
    }

    if (attempts >= MAX_RETRY_ATTEMPTS && status === TRANSACTION_STATUS.PENDING) {
      await conn.reply(chat, `Transaksi timeout setelah ${MAX_RETRY_ATTEMPTS * 5} detik. Silakan hubungi admin untuk pengecekan manual.\nRefID: ${refID}`, null)
      await delay(1000)
      await notifyOwner(conn, "Timeout", produk, harga)
    }
  } catch (error) {
    console.error("Error in processDigitalOrder:", error)
    await handleTransactionError(error, conn, user, refID, harga, expired)
  }
}

export const processPremiumPPJ = async (conn, user, name, chat, code, refID, produk, harga, number, chatKey, expired) => {
  try {
    const userData = global.db.data.users[user]
    if (!userData) throw new Error("User data not found")

    const hari = parseValidInteger(code.replace("premiumppj", ""), 1, 365)
    if (hari === null) {
      await conn.reply(chat, "Jumlah hari tidak valid (1-365)")
      return
    }

    const caption = getTransactionCaption(TRANSACTION_STATUS.SUCCESS, refID, produk, harga, "")
    const image = getTransactionImage(TRANSACTION_STATUS.SUCCESS)

    await conn.adReply(chat, caption, `Halo ${name}, ${wish()}`, global.config.watermark, image, global.config.website, null)
    if (chatKey) conn.sendMessage(chat, { delete: chatKey })

    await delay(1000)
    await notifyOwner(conn, "Berhasil", produk, harga)

    const jumlahHari = MILLISECONDS_PER_DAY * hari
    const now = Date.now()
    userData.premiumTime = now < userData.premiumTime ? userData.premiumTime + jumlahHari : now + jumlahHari
    userData.premium = true

    finalizeTransactionStatus(refID, TRANSACTION_STATUS.SUCCESS)
    await addTransactionHistory(user, true, refID, harga, produk)

    if (expired) clearTimeout(expired)
    if (conn?.pembayaran) delete conn.pembayaran[user]
  } catch (error) {
    console.error("Error in processPremiumPPJ:", error)
    await handleTransactionError(error, conn, user, refID, harga, expired)
  }
}

export const processSewaPPJ = async (conn, user, name, chat, code, refID, produk, harga, number, chatKey, expired) => {
  try {
    const groupData = global.db.data.chats[number + "@g.us"]
    if (!groupData) throw new Error("Group data not found")

    const hari = parseValidInteger(code.replace("sewappj", ""), 1, 365)
    if (hari === null) {
      await conn.reply(chat, "Jumlah hari tidak valid (1-365)")
      return
    }

    const caption = getTransactionCaption(TRANSACTION_STATUS.SUCCESS, refID, produk, harga, "")
    const image = getTransactionImage(TRANSACTION_STATUS.SUCCESS)

    await conn.adReply(chat, caption, `Halo ${name}, ${wish()}`, global.config.watermark, image, global.config.website, null)
    if (chatKey) conn.sendMessage(chat, { delete: chatKey })

    await delay(1000)
    await notifyOwner(conn, "Berhasil", produk, harga)

    const jumlahHari = MILLISECONDS_PER_DAY * hari
    const now = Date.now()
    groupData.expired = now < groupData.expired ? groupData.expired + jumlahHari : now + jumlahHari

    finalizeTransactionStatus(refID, TRANSACTION_STATUS.SUCCESS)
    await addTransactionHistory(user, true, refID, harga, produk)

    if (expired) clearTimeout(expired)
    if (conn?.pembayaran) delete conn.pembayaran[user]
  } catch (error) {
    console.error("Error in processSewaPPJ:", error)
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

    finalizeTransactionStatus(refID, TRANSACTION_STATUS.SUCCESS)
    await addTransactionHistory(user, true, refID, harga, produk)

    if (chatKey) conn.sendMessage(chat, { delete: chatKey })
    if (expired) clearTimeout(expired)
    if (conn?.pembayaran) delete conn.pembayaran[user]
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

    const caption = [
      "*TRANSAKSI SUKSES*",
      "",
      `Nominal : Rp ${toRupiah(harga)}`,
      `Tipe    : ${capitalize(type)}`,
      `${capitalize(type)} : +Rp ${toRupiah(harga)}`,
      `${capitalize(type)} Sekarang : Rp ${toRupiah(newBalance)}`,
      `Waktu Penyelesaian : ${formattedDate(Date.now())}`,
      "",
      `Terima kasih telah ${type === "donasi" ? "berdonasi" : "melakukan deposit"} di *${conn.user.name}*.`,
    ].join("\n")

    const imagePath = sanitizePath(`./media/${type}.jpg`)
    let image = Buffer.from("")
    try {
      image = fs.readFileSync(imagePath)
    } catch {}

    await conn.adReply(chat, caption, `Halo ${name}, ${wish()}`, global.config.watermark, image, global.config.website, null)

    finalizeTransactionStatus(refID, TRANSACTION_STATUS.SUCCESS)
    await addTransactionHistory(user, true, refID, harga, type)

    if (chatKey) conn.sendMessage(chat, { delete: chatKey })
    await delay(1000)
    await notifyOwner(conn, "Berhasil", type, harga)

    if (expired) clearTimeout(expired)
    if (conn?.pembayaran) delete conn.pembayaran[user]
  } catch (error) {
    console.error("Error in processDonationOrDeposit:", error)
    await handleTransactionError(error, conn, user, refID, harga, expired)
  }
}

const resolveProductPrice = async (code, fallbackHarga, senderKey = null) => {
  if (PRODUCT_TYPES.SEWAPPJ.test(code)) {
    const hari = parseValidInteger(code.replace(/sewappj/i, ""), 1, 365)
    try {
      const sewaList = JSON.parse(fs.readFileSync("./json/sewaPrice.json", "utf-8"))
      const found = sewaList.find((v) => v.durasi === hari)
      if (found) return found.price
    } catch (e) {
      console.error(e)
    }
    return 0
  }

  if (PRODUCT_TYPES.PANEL.test(code)) {
    const packageId = code.replace(/^panel_/i, "")
    try {
      const res = await getPackages()
      const found = res?.data?.find((p) => p.id === packageId)
      if (found) return Number(found.price)
    } catch (e) {
      console.error(e)
    }
    return 0
  }

  if (PRODUCT_TYPES.PANELPPJ.test(code)) {
    const serverId = code.replace(/^panelppj_/i, "")
    try {
      const userServers = senderKey ? global.db.data.users[senderKey]?.servers || [] : []
      const server = userServers.find((s) => s.id === serverId || s.pterodactylIdentifier === serverId)
      const res = await getPackages()
      const found = res?.data?.find((p) => p.id === server?.packageId) || res?.data?.[0]
      if (found) return Number(found.price)
    } catch (e) {
      console.error(e)
    }
    return 0
  }

  if (PRODUCT_TYPES.PREMIUM.test(code) || PRODUCT_TYPES.PREMIUMPPJ.test(code)) {
    const hari = parseValidInteger(code.replace(/prem(ppj)?/i, ""), 1, 365)
    try {
      const premList = JSON.parse(fs.readFileSync("./json/premiumPrice.json", "utf-8"))
      const found = premList.find((v) => v.durasi === hari)
      if (found) return found.price
    } catch (e) {
      console.error(e)
    }
    return 0
  }

  return Number(fallbackHarga)
}

export const processQrisPayment = async (m, conn, usedPrefix, command, code, number, harga, produk, cancel, senderKey, details = null) => {
  if (!conn.pembayaran) conn.pembayaran = {}

  if (cancel) {
    if (typeof conn.pembayaran[senderKey] === "undefined") {
      return m.reply("Kamu tidak memiliki transaksi yang sedang berjalan.")
    }

    const activeRefID = conn.pembayaran[senderKey].refID
    await cancelTransaction(activeRefID)
    if (global.db.data.bots.transaksi?.[activeRefID]) {
      global.db.data.bots.transaksi[activeRefID].status = "cancel"
    }

    await m.reply("Transaksi berhasil dibatalkan.")
    await conn.sendMessage(m.chat, { delete: conn.pembayaran[senderKey].key })
    clearTimeout(conn.pembayaran[senderKey].expired)
    delete conn.pembayaran[senderKey]
    return
  }

  if (typeof conn.pembayaran[senderKey] !== "undefined") {
    return m.reply("Kamu masih memiliki transaksi yang sedang berjalan.")
  }

  try {
    let finalHarga = 0

    if (!PRODUCT_TYPES.PREMIUM.test(code) && !PRODUCT_TYPES.SEWAPPJ.test(code) && !PRODUCT_TYPES.PANEL.test(code) && !PRODUCT_TYPES.PANELPPJ.test(code)) {
      const item = await getProduk(code)
      if (!item || (!item.buyer_product_status && !item.seller_product_status)) {
        return m.reply("Status produk ini sedang Tidak Ready.")
      }
      finalHarga = Number(item.price)
    } else {
      finalHarga = await resolveProductPrice(code, harga, senderKey)
    }

    if (!isNumber(finalHarga) || finalHarga <= 0) {
      return m.reply("Harga produk tidak valid.")
    }

    const panelOrderData = details || global.db?.data?.bots?.panelOrders?.[senderKey] || null
    if (PRODUCT_TYPES.PANEL.test(code)) {
      const expectedPkg = code.replace(/^panel_/i, "")
      if (!panelOrderData || panelOrderData.packageId !== expectedPkg) {
        return m.reply("Data pemesanan panel tidak valid atau sudah kadaluarsa. Silakan ulangi pemesanan.")
      }
    }

    const refID = generateRefID()
    const qris = await createQris(finalHarga, refID)

    if (!qris || !qris.actions || !qris.actions[0]) {
      return m.reply("Gagal membuat QRIS, silakan coba lagi.")
    }

    const caption = [
      "*TRANSAKSI TELAH DIBUAT*",
      "",
      `Produk : ${produk}`,
      `Harga  : Rp ${toRupiah(finalHarga)}`,
      `Dibuat : ${formattedDate(Date.now())}`,
      `Expired: 15 Menit`,
      "",
      `_Scan QRIS di atas dengan nominal tepat *Rp ${toRupiah(finalHarga)}*._`,
      `_Setelah pembayaran terverifikasi, pesanan akan diproses otomatis._`,
      "",
      `_Catatan: Nominal harus tepat sesuai yang tertera._`,
    ].join("\n").trim()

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
      details: panelOrderData,
      time: Date.now(),
      expired: setTimeout(async () => {
        try {
          await cancelTransaction(refID)
          if (global.db.data.bots.transaksi?.[refID]) {
            global.db.data.bots.transaksi[refID].status = "expire"
          }
          await m.reply("Transaksi telah Expired.")
          await conn.sendMessage(m.chat, { delete: sent.key })
        } catch (error) {
          console.error("Error handling expired transaction:", error)
        } finally {
          if (conn.pembayaran) delete conn.pembayaran[senderKey]
        }
      }, TRANSACTION_TIMEOUT),
    }

    if (!global.db.data.bots.transaksi) global.db.data.bots.transaksi = {}
    global.db.data.bots.transaksi[refID] = {
      refID,
      user: senderKey,
      chat: m.chat,
      type: "qris",
      code,
      produk,
      harga: finalHarga,
      number: number || senderKey.split("@")[0],
      details: panelOrderData,
      status: qris.transaction_status || "pending",
      time: Date.now(),
    }
  } catch (error) {
    console.error("Error processing QRIS payment:", error)
    await m.reply("Terjadi kesalahan saat membuat transaksi. Silakan coba lagi.")
  }
}

export const processDepositPayment = async (m, conn, usedPrefix, senderKey, code, number, harga, produk, details = null) => {
  const user = global.db.data.users[senderKey]
  if (!user) {
    return m.reply("Data pengguna tidak ditemukan.")
  }

  let item = null
  let finalHarga = 0

  if (!PRODUCT_TYPES.PREMIUM.test(code) && !PRODUCT_TYPES.SEWAPPJ.test(code) && !PRODUCT_TYPES.PANEL.test(code) && !PRODUCT_TYPES.PANELPPJ.test(code)) {
    item = await getProduk(code)
    if (!item || (!item.buyer_product_status && !item.seller_product_status)) {
      return m.reply("Status produk ini sedang Tidak Ready.")
    }
    finalHarga = Number(item.price)
  } else {
    finalHarga = await resolveProductPrice(code, harga, senderKey)
  }

  if (!isNumber(finalHarga) || finalHarga <= 0) {
    return m.reply("Harga tidak valid.")
  }

  if (PRODUCT_TYPES.DEPOSIT.test(code)) {
    return m.reply("Anda tidak bisa membeli saldo deposit menggunakan saldo deposit.")
  }

  const panelDetails = details || global.db?.data?.bots?.panelOrders?.[senderKey] || null
  if (PRODUCT_TYPES.PANEL.test(code)) {
    const expectedPkg = code.replace(/^panel_/i, "")
    if (!panelDetails || panelDetails.packageId !== expectedPkg) {
      return m.reply("Detail pemesanan panel tidak valid atau sudah kadaluarsa. Silakan ulangi pemesanan.")
    }
  }

  const release = await transactionMutex.acquire()
  try {
    if (!isNumber(user.deposit) || user.deposit < finalHarga) {
      return m.reply(`Saldo Deposit Anda tidak mencukupi.\nSaldo: Rp ${toRupiah(user.deposit || 0)}\nHarga: Rp ${toRupiah(finalHarga)}\n\nSilakan deposit terlebih dahulu menggunakan perintah *${usedPrefix}deposit*.`)
    }
    user.deposit -= finalHarga
  } finally {
    release()
  }

  const refID = generateRefID()
  const name = user.registered ? user.name : m.name

  try {
    if (PRODUCT_TYPES.PREMIUMPPJ.test(code)) {
      await processPremiumPPJ(conn, senderKey, name, m.chat, code, refID, produk, finalHarga, number, null, null)
    } else if (PRODUCT_TYPES.SEWAPPJ.test(code)) {
      await processSewaPPJ(conn, senderKey, name, m.chat, code, refID, produk, finalHarga, number, null, null)
    } else if (PRODUCT_TYPES.PREMIUM.test(code)) {
      await processPremiumPurchase(conn, senderKey, name, m.chat, code, refID, produk, finalHarga, null, null, null)
    } else if (PRODUCT_TYPES.DONATION.test(code)) {
      await processDonationOrDeposit(conn, senderKey, name, m.chat, "donasi", refID, finalHarga, null, null, null)
    } else if (PRODUCT_TYPES.PANEL.test(code)) {
      await processPanelPurchase(conn, senderKey, name, m.chat, code, refID, produk, finalHarga, panelDetails, null, null)
    } else if (PRODUCT_TYPES.PANELPPJ.test(code)) {
      await processPanelPPJ(conn, senderKey, name, m.chat, code, refID, produk, finalHarga, number, null, null)
    } else if (item) {
      await processDigitalOrder(conn, senderKey, name, m.chat, code, refID, produk, finalHarga, number, null, null)
    } else {
      await refundUserDeposit(senderKey, finalHarga)
      return m.reply("Jenis transaksi tidak dikenali.")
    }
  } catch (err) {
    console.error("Error executing deposit transaction:", err)
    await refundUserDeposit(senderKey, finalHarga)
    await m.reply("Terjadi kesalahan saat memproses transaksi. Saldo Anda telah dikembalikan.")
  }
}

const formatServerInfo = (server, clientAccount) => {
  const expiryFormatted = server.expiryDate ? moment(server.expiryDate).tz(TIMEZONE).format("DD/MM/YYYY HH:mm") : "-"
  const panelUrl = global.config.panel
  const lines = [
    `*PEMBELIAN PANEL BERHASIL*`,
    ``,
    `ID Server: *${server.id}*`,
    `Nama Server: *${server.name}*`,
    `Status: *${server.status}*`,
    `IP Server: *${server.ip}*`,
    `Spesifikasi: RAM *${server.specs?.ram || "-"}* | CPU *${server.specs?.cpu || "-"}* | Disk *${server.specs?.disk || "-"}*`,
    `Kedaluwarsa: *${expiryFormatted}*`,
    `Link Panel: *${panelUrl}*`,
  ]
  if (clientAccount?.isNewAccount) {
    lines.push(
      ``,
      `*AKUN PTERODACTYL:*`,
      `Email: *${clientAccount.email}*`,
      `Username: *${clientAccount.username}*`,
      `Password Sementara: *${clientAccount.temporaryPassword}*`,
      `_Silakan login dan ubah password akun Anda._`
    )
  }
  return lines.join("\n").trim()
}

const saveUserServer = async (user, server, packageId) => {
  const release = await databaseMutex.acquire()
  try {
    const userData = global.db.data.users[user]
    if (!userData) return
    if (!Array.isArray(userData.servers)) userData.servers = []
    userData.servers.push({
      id: server.id,
      name: server.name,
      pterodactylIdentifier: server.pterodactylIdentifier,
      pterodactylServerId: server.pterodactylServerId,
      status: server.status,
      ip: server.ip,
      specs: server.specs,
      expiryDate: server.expiryDate,
      clientEmail: server.clientEmail,
      clientName: server.clientName,
      packageId,
      createdAt: Date.now(),
    })
  } finally {
    release()
  }
}

const refundUserDeposit = async (user, harga) => {
  const release = await databaseMutex.acquire()
  try {
    const userData = global.db.data.users[user]
    if (userData) userData.deposit += harga
  } finally {
    release()
  }
}

const updateServerExpiry = async (user, serverId, server) => {
  const release = await databaseMutex.acquire()
  try {
    const userData = global.db.data.users[user]
    if (!userData || !Array.isArray(userData.servers)) return
    const target = userData.servers.find((s) => s.id === serverId)
    if (target) {
      target.expiryDate = server.expiryDate
      target.status = server.status
    }
  } finally {
    release()
  }
}

export const processPanelPurchase = async (conn, user, name, chat, code, refID, produk, harga, details, chatKey, expired) => {
  try {
    if (!details || !details.packageId) {
      throw new Error("Detail pemesanan panel tidak lengkap")
    }

    const res = await createServer(details)
    if (!res.success || !res.data?.server) {
      await refundUserDeposit(user, harga)
      await addTransactionHistory(user, false, refID, harga, "refund")
      finalizeTransactionStatus(refID, TRANSACTION_STATUS.FAILED)
      const errCaption = getTransactionCaption(TRANSACTION_STATUS.FAILED, refID, produk, harga)
      const errImage = getTransactionImage(TRANSACTION_STATUS.FAILED)
      const errorMsg = `${errCaption}\n\n*Penyebab:* ${res.message || "Gagal membuat server"}`
      await conn.adReply(chat, errorMsg, `Halo ${name}, ${wish()}`, global.config.watermark, errImage, global.config.website, null)

      if (chatKey) conn.sendMessage(chat, { delete: chatKey })
      if (expired) clearTimeout(expired)
      if (conn?.pembayaran) delete conn.pembayaran[user]
      if (global.db?.data?.bots?.panelOrders) delete global.db.data.bots.panelOrders[user]
      await notifyOwner(conn, "Gagal (Refund)", produk, harga)
      return
    }

    const { server, clientAccount } = res.data
    await saveUserServer(user, server, details.packageId)

    const infoText = formatServerInfo(server, clientAccount)
    await conn.reply(user, infoText, null)

    const receiptCaption = getTransactionCaption(TRANSACTION_STATUS.SUCCESS, refID, produk, harga, server.id)
    const successImage = getTransactionImage(TRANSACTION_STATUS.SUCCESS)
    const fullReceipt = `${receiptCaption}\n\n_Detail akun dan server telah dikirimkan ke chat pribadi Anda._`
    await conn.adReply(chat, fullReceipt, `Halo ${name}, ${wish()}`, global.config.watermark, successImage, global.config.website, null)

    finalizeTransactionStatus(refID, TRANSACTION_STATUS.SUCCESS)
    await addTransactionHistory(user, true, refID, harga, produk)
    await notifyOwner(conn, "Berhasil", produk, harga)

    if (chatKey) conn.sendMessage(chat, { delete: chatKey })
    if (expired) clearTimeout(expired)
    if (conn?.pembayaran) delete conn.pembayaran[user]
    if (global.db?.data?.bots?.panelOrders) delete global.db.data.bots.panelOrders[user]
  } catch (error) {
    console.error("Error in processPanelPurchase:", error)
    await handleTransactionError(error, conn, user, refID, harga, expired)
  }
}

export const processPanelPPJ = async (conn, user, name, chat, code, refID, produk, harga, serverId, chatKey, expired) => {
  try {
    const res = await renewServer(serverId, 1)
    if (!res.success || !res.data?.server) {
      await refundUserDeposit(user, harga)
      await addTransactionHistory(user, false, refID, harga, "refund")
      finalizeTransactionStatus(refID, TRANSACTION_STATUS.FAILED)
      const errCaption = getTransactionCaption(TRANSACTION_STATUS.FAILED, refID, produk, harga)
      const errImage = getTransactionImage(TRANSACTION_STATUS.FAILED)
      const errorMsg = `${errCaption}\n\n*Penyebab:* ${res.message || "Gagal memperpanjang server"}`
      await conn.adReply(chat, errorMsg, `Halo ${name}, ${wish()}`, global.config.watermark, errImage, global.config.website, null)

      if (chatKey) conn.sendMessage(chat, { delete: chatKey })
      if (expired) clearTimeout(expired)
      if (conn?.pembayaran) delete conn.pembayaran[user]
      await notifyOwner(conn, "Gagal (Refund)", produk, harga)
      return
    }

    const server = res.data.server
    await updateServerExpiry(user, serverId, server)

    const expiryFormatted = server.expiryDate ? moment(server.expiryDate).tz(TIMEZONE).format("DD/MM/YYYY HH:mm") : "-"
    const caption = getTransactionCaption(TRANSACTION_STATUS.SUCCESS, refID, produk, harga, server.id)
    const image = getTransactionImage(TRANSACTION_STATUS.SUCCESS)
    const fullReceipt = `${caption}\n\n*Masa aktif diperpanjang hingga:* ${expiryFormatted}`
    await conn.adReply(chat, fullReceipt, `Halo ${name}, ${wish()}`, global.config.watermark, image, global.config.website, null)

    finalizeTransactionStatus(refID, TRANSACTION_STATUS.SUCCESS)
    await addTransactionHistory(user, true, refID, harga, produk)
    await notifyOwner(conn, "Berhasil", produk, harga)

    if (chatKey) conn.sendMessage(chat, { delete: chatKey })
    if (expired) clearTimeout(expired)
    if (conn?.pembayaran) delete conn.pembayaran[user]
  } catch (error) {
    console.error("Error in processPanelPPJ:", error)
    await handleTransactionError(error, conn, user, refID, harga, expired)
  }
}
