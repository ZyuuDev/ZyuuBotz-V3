import axios from "axios"
import fetch from "node-fetch"
import moment from "moment-timezone"
import fs from "fs"
import path from "path"
import os from "os"
import archiver from "archiver"
import FormData from "form-data"
import { Mutex } from "async-mutex"
import { groups, delay, isNumber, toRupiah, capitalize } from "./func.js"
import { cekSaldo } from "./digiflazz.js"
import createAzanImage from "./createAzanImage.js"
import Helper from "./helper.js"
import Panel from "./panel.js"
import { formattedDate, processPanelPurchase, processDigitalOrder, processLimitPurchase, processPanelPPJ, processPremiumPPJ, processSewaPPJ, processPremiumPurchase, processDonationOrDeposit, databaseMutex, PRODUCT_TYPES } from "./transaksi.js"

const TIMEZONE = process.env.TIMEZONE
const MILLISECONDS_PER_DAY = Number(process.env.MILLISECONDS_PER_DAY) || 86400000
const TEMP_FILE_MAX_AGE = 1000 * 60 * 5
const LOW_BALANCE_THRESHOLD = 10000
const RATE_LIMIT_DELAY = 1000

const panel = new Panel()
const paymentMutex = new Mutex()
const cachedRemindersJson = JSON.parse(fs.readFileSync("./json/reminders.json", "utf-8"))

export { generateRefID, sanitizePath, parseValidInteger } from "./transaksi.js"

export { formattedDate }

export async function resetAll() {
  const release = await databaseMutex.acquire()
  try {
    const { users = {}, chats = {} } = global.db?.data || {}

    Object.values(users).forEach((user) => {
      if (!user) return
      if (typeof user.limit !== "number" || user.limit < 50) user.limit = 50
      if (user.chat > 0) user.chat = 0
      if (user.command > 0) user.command = 0
    })

    Object.values(chats).forEach((chat) => {
      if (!chat?.member) return

      Object.values(chat.member).forEach((member) => {
        if (!member) return
        if (member.chat > 0) member.chat = 0
        if (member.command > 0) member.command = 0
      })
    })

    const bot = global.db?.data?.bots
    if (bot?.replyText) {
      const oneDayAgo = Date.now() - MILLISECONDS_PER_DAY
      for (const id in bot.replyText) {
        if (bot.replyText[id]?.time < oneDayAgo) {
          delete bot.replyText[id]
        }
      }
    }
  } catch (error) {
    console.error("❌ Error in resetAll:", error)
  } finally {
    release()
  }
}

async function resetMarketPrice(items, label) {
  const release = await databaseMutex.acquire()
  try {
    Object.values(items).forEach((item) => {
      item.hargaBefore = item.harga
    })
  } catch (error) {
    console.error(`Error in ${label}:`, error)
  } finally {
    release()
  }
}

export function resetCryptoPrice() {
  return resetMarketPrice(global.db.data.bots.invest.item, "resetCryptoPrice")
}

export function resetSahamPrice() {
  return resetMarketPrice(global.db.data.bots.saham.item, "resetSahamPrice")
}

async function newChart(items, label) {
  const release = await databaseMutex.acquire()
  try {
    const now = Date.now()
    Object.values(items).forEach((item) => {
      item.open = item.harga
      item.high = item.harga
      item.low = item.harga
      if (!item.chart) item.chart = {}
      item.chart[now] = [item.harga, item.harga, item.harga, item.harga]
      item.chartNow = now
      item.lastTradeType = ""
      item.momentum = (item.momentum || 0) * 0.5
    })
  } catch (error) {
    console.error(`Error in ${label}:`, error)
  } finally {
    release()
  }
}

export function newChartSaham() {
  return newChart(global.db.data.bots.saham.item, "newChartSaham")
}

export function newChartCrypto() {
  return newChart(global.db.data.bots.invest.item, "newChartCrypto")
}

async function resetVolume(items, label) {
  const release = await databaseMutex.acquire()
  try {
    Object.values(items).forEach((item) => {
      item.volumeBuy = 0
      item.volumeSell = 0
      item.bidVolume = 0
      item.offerVolume = 0
    })
  } catch (error) {
    console.error(`Error in ${label}:`, error)
  } finally {
    release()
  }
}

export function resetVolumeSaham() {
  return resetVolume(global.db.data.bots.saham.item, "resetVolumeSaham")
}

export function resetVolumeCrypto() {
  return resetVolume(global.db.data.bots.invest.item, "resetVolumeCrypto")
}

const CLEANUP_MAX_AGE = 90 * 24 * 60 * 60 * 1000 // 90 hari

async function cleanupItems(items, label) {
  const cutoff = Date.now() - CLEANUP_MAX_AGE
  let deletedCharts = 0
  let deletedTrades = 0

  Object.values(items).forEach((item) => {
    if (!item) return

    // Hapus chart entries yang lebih dari 90 hari
    if (item.chart && typeof item.chart === "object") {
      for (const timestamp of Object.keys(item.chart)) {
        if (Number(timestamp) < cutoff) {
          delete item.chart[timestamp]
          deletedCharts++
        }
      }
    }

    // Hapus trade records yang lebih dari 90 hari
    if (Array.isArray(item.trade)) {
      const before = item.trade.length
      item.trade = item.trade.filter((t) => (t?.timestamp || t?.time || 0) > cutoff)
      deletedTrades += before - item.trade.length
    }
  })

  if (deletedCharts > 0 || deletedTrades > 0) {
    console.log(`[${label}] Cleanup: ${deletedCharts} chart entries, ${deletedTrades} trade records dihapus (>90 hari)`)
  }
}

export async function cleanupOldMarketData() {
  const release = await databaseMutex.acquire()
  try {
    const bots = global.db?.data?.bots
    if (bots?.invest?.item) await cleanupItems(bots.invest.item, "Crypto")
    if (bots?.saham?.item) await cleanupItems(bots.saham.item, "Saham")
  } catch (error) {
    console.error("Error in cleanupOldMarketData:", error)
  } finally {
    release()
  }
}

export function clearTmp() {
  try {
    const __dirname = Helper.__dirname(import.meta.url)
    const tmpDirs = [os.tmpdir(), path.join(__dirname, "../tmp")]
    const filenames = []

    tmpDirs.forEach((dirname) => {
      try {
        fs.readdirSync(dirname).forEach((file) => {
          filenames.push(path.join(dirname, file))
        })
      } catch (err) {
        console.error(`Error reading directory ${dirname}:`, err)
      }
    })

    const cutoffTime = Date.now() - TEMP_FILE_MAX_AGE

    filenames.forEach((file) => {
      try {
        const stats = fs.statSync(file)
        if (stats.isFile() && stats.mtimeMs < cutoffTime) {
          fs.unlinkSync(file)
        }
      } catch (err) {}
    })
  } catch (error) {
    console.error("Error in clearTmp:", error)
  }
}

const BACKUP_EXCLUDE = ["node_modules", "tmp", "sessions", "sessions-jadibot", ".git", "*.zip"]

export function createBackupZip(filename) {
  return new Promise((resolve, reject) => {
    const output = fs.createWriteStream(filename)
    const archive = archiver("zip", { zlib: { level: 9 } })
    output.on("close", () => resolve(archive.pointer()))
    archive.on("error", reject)
    archive.pipe(output)
    archive.glob("**/*", { cwd: "./", ignore: BACKUP_EXCLUDE.map((dir) => `${dir}/**`) })
    archive.finalize()
  })
}

export async function sendToTelegram(filepath, caption) {
  const token = process.env.BOT_TELE_TOKEN
  const chatId = process.env.TELE_CHAT_ID
  if (!token || !chatId) return
  const form = new FormData()
  form.append("chat_id", chatId)
  form.append("caption", caption)
  form.append("document", fs.createReadStream(filepath), path.basename(filepath))
  const res = await fetch(`https://api.telegram.org/bot${token}/sendDocument`, {
    method: "POST",
    body: form,
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(`Telegram ${res.status}: ${body.description || res.statusText}`)
  }
}

export async function runBackup(conn, waChat, m, target = "both") {
  const filename = `backupsc-${moment.tz(TIMEZONE).format("DD-MM-YYYY-HH-mm-ss")}.zip`
  try {
    const totalBytes = await createBackupZip(filename)
    const caption = `Backup SC selesai\nWaktu  : ${moment.tz(TIMEZONE).format("DD-MM-YYYY HH:mm:ss")}\nUkuran : ${(totalBytes / 1024).toFixed(1)} KB`
    if (target === "tele" || target === "both") {
      await sendToTelegram(filename, caption).catch((e) => console.error("[BackupSC] Telegram error:", e.message))
    }
    if ((target === "wa" || target === "both") && conn && waChat && m) {
      await conn.reply(waChat, caption, m)
      await conn.sendFile(waChat, filename, "backupsc.zip", "", m)
    }
  } catch (e) {
    console.error("[BackupSC] Error:", e.message)
    if (conn && waChat && m) await conn.reply(waChat, `Backup gagal: ${e.message}`, m).catch(() => {})
  } finally {
    if (fs.existsSync(filename)) fs.unlinkSync(filename)
  }
}

export async function checkBackupSC(conn) {
  if (!global.db?.data) return
  const bot = global.db.data.bots
  const hours = bot.backupInterval || 0
  if (!hours) return
  if (Date.now() - (bot.lastBackupSC || 0) < hours * 3600000) return
  bot.lastBackupSC = Date.now()
  await runBackup(conn, null, null, "tele").catch(console.error)
}

export function Backup() {
  try {
    fs.readdirSync("./")
      .filter((v) => /^backupsc-.*\.zip$/i.test(v))
      .forEach((f) => {
        try {
          fs.rmSync(`./${f}`)
        } catch (err) {
          console.error(`Error removing stale backup ${f}:`, err)
        }
      })
  } catch (error) {
    console.error("Error in Backup cleanup:", error)
  }
}

async function createBackupDBZip() {
  const ts = moment.tz(TIMEZONE).format("DD-MM-YYYY-HH-mm-ss")
  const jsonPath = `backupdb-${ts}.json`
  const zipPath = `backupdb-${ts}.zip`
  fs.writeFileSync(jsonPath, JSON.stringify(global.db.data ?? {}))
  try {
    const totalBytes = await new Promise((resolve, reject) => {
      const output = fs.createWriteStream(zipPath)
      const archive = archiver("zip", { zlib: { level: 9 } })
      output.on("close", () => resolve(archive.pointer()))
      archive.on("error", reject)
      archive.pipe(output)
      archive.file(jsonPath, { name: "database.json" })
      archive.finalize()
    })
    return { zipPath, totalBytes }
  } finally {
    if (fs.existsSync(jsonPath)) fs.unlinkSync(jsonPath)
  }
}

export async function runBackupDB(conn, waChat, m, target = "both") {
  const { zipPath, totalBytes } = await createBackupDBZip()
  try {
    const caption = `Backup DB selesai\nWaktu  : ${moment.tz(TIMEZONE).format("DD-MM-YYYY HH:mm:ss")}\nUkuran : ${(totalBytes / 1024).toFixed(1)} KB`
    if (target === "tele" || target === "both") {
      await sendToTelegram(zipPath, caption).catch((e) => console.error("[BackupDB] Telegram error:", e.message))
    }
    if ((target === "wa" || target === "both") && conn && waChat && m) {
      await conn.reply(waChat, caption, m)
      await conn.sendFile(waChat, zipPath, "backupdb.zip", "", m)
    }
  } catch (e) {
    console.error("[BackupDB] Error:", e.message)
    if (conn && waChat && m) await conn.reply(waChat, `Backup DB gagal: ${e.message}`, m).catch(() => {})
  } finally {
    if (fs.existsSync(zipPath)) fs.unlinkSync(zipPath)
  }
}

export async function checkBackupDB(conn) {
  if (!global.db?.data) return
  const bot = global.db.data.bots
  const hours = bot.backupDBInterval || 0
  if (!hours) return
  if (Date.now() - (bot.lastBackupDB || 0) < hours * 3600000) return
  bot.lastBackupDB = Date.now()
  await runBackupDB(conn, null, null, "tele").catch(console.error)
}

export async function checkGempa(conn) {
  try {
    if (!global.db?.data) return
    const chat = global.db.data.chats
    const bot = global.db.data.bots

    const response = await axios.get("https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json", {
      timeout: 10000,
    })
    const gempa = response.data.Infogempa.gempa

    if (gempa.DateTime === bot.gempaDateTime) return

    bot.gempaDateTime = gempa.DateTime

    for (const jid of groups(conn)) {
      try {
        if (!chat[jid]?.notifgempa) continue
        if (gempa.DateTime === chat[jid].gempaDateTime) continue

        chat[jid].gempaDateTime = gempa.DateTime

        const caption = ["*BMKG Notif Gempa!*", "", `Koordinat: ${gempa.Coordinates}`, `Magnitude: ${gempa.Magnitude}`, `Kedalaman: ${gempa.Kedalaman}`, "", `_Wilayah: ${gempa.Wilayah}, Potensi: ${gempa.Potensi}_`, "", `_Dihimbau untuk warga yang berada di wilayah *${gempa.Dirasakan}* untuk selalu berhati-hati!_`].join("\n").trim()

        const imageBuffer = await conn.getFile("https://data.bmkg.go.id/DataMKG/TEWS/" + gempa.Shakemap)
        await conn.sendFile(jid, imageBuffer.data, "map.jpg", caption, false)
      } catch (error) {
        console.error(`Error sending gempa notification to ${jid}:`, error)
      }

      await delay(RATE_LIMIT_DELAY)
    }
  } catch (error) {
    console.error("Error in checkGempa:", error.message)
  }
}

export async function checkSholat(conn) {
  try {
    if (!global.db?.data) return
    const nowMoment = moment().tz(TIMEZONE)
    const now = nowMoment.format("HH:mm")

    for (const jid of groups(conn)) {
      try {
        const chatData = global.db.data.chats[jid]
        if (!chatData) continue

        const notifAdzan = chatData.notifAdzan
        const notifSholat = chatData.notifSholat
        if (!notifAdzan || !notifSholat) continue
        const { kota, jadwalSholat } = notifSholat
        if (!kota || !jadwalSholat) continue

        if (notifSholat.currentPrayer && jadwalSholat[notifSholat.currentPrayer] !== now) {
          notifSholat.currentPrayer = ""
        }

        for (const [jadwal, waktu] of Object.entries(jadwalSholat)) {
          if (waktu !== now || notifSholat.currentPrayer === jadwal) continue

          notifSholat.currentPrayer = jadwal

          const isDhuhaOrImsak = /dhuha|imsak/i.test(jadwal)
          const title = isDhuhaOrImsak ? `Waktu ${capitalize(jadwal)} Sudah Tiba!` : `Adzan ${capitalize(jadwal)} Sudah Berkumandang!`

          await createAzanImage(title, `Untuk Wilayah ${kota}`)

          const thumbnail = fs.readFileSync("./media/adzan.png")
          const { reminders } = cachedRemindersJson

          const caption = [`*${title}*`, "", `Wilayah: *${kota}*`, `Waktu: *${now}*`, "", reminders[Math.floor(Math.random() * reminders.length)].message].join("\n")

          await conn.adReply(jid, caption, title, `Untuk Wilayah ${kota}`, thumbnail, global.config.website, false)
        }
      } catch (err) {
        console.error(`Error checking sholat for ${jid}:`, err)
      }

      await delay(RATE_LIMIT_DELAY)
    }
  } catch (error) {
    console.error("Error in checkSholat:", error)
  }
}

export async function checkSewa(conn) {
  try {
    if (!global.db?.data) return
    const chat = global.db.data.chats
    const now = Date.now()
    const expiredGroups = Object.keys(chat).filter((id) => chat[id].expired > 0 && now > chat[id].expired)

    for (const groupId of expiredGroups) {
      try {
        const ownerList = global.config.owner.map(([jid, name]) => `Name : ${name}\nwa.me/${jid}`).join("\n\n")

        await conn.reply(groupId, `Waktunya *${conn?.user?.name || "Bot"}* Untuk Meninggalkan Group\n\n` + `_Jika ingin Sewa lagi, silahkan hubungi owner!_\n\n${ownerList}`, null)
        await conn.groupLeave(groupId)
        chat[groupId].expired = 0
      } catch (error) {
        console.error(`Error processing group ${groupId}:`, error.message)
        chat[groupId].expired = 0
      }
      await delay(1000)
    }
  } catch (error) {
    console.error("Error in checkSewa:", error)
  }
}

export async function checkPremium() {
  const release = await databaseMutex.acquire()
  try {
    if (!global.db?.data) return
    const user = global.db.data.users
    const now = Date.now()
    const expiredUsers = Object.keys(user).filter((id) => user[id].premiumTime > 0 && now > user[id].premiumTime)

    expiredUsers.forEach((userId) => {
      user[userId].premiumTime = 0
      user[userId].premium = false
    })
  } catch (error) {
    console.error("Error in checkPremium:", error.message)
  } finally {
    release()
  }
}

const getMarketDepth = (marketCapHarga) => {
  if (marketCapHarga <= 200000000000) return { baseDepth: 500, maxMove: 0.03 }
  if (marketCapHarga <= 1000000000000) return { baseDepth: 2000, maxMove: 0.02 }
  if (marketCapHarga <= 10000000000000) return { baseDepth: 5000, maxMove: 0.015 }
  return { baseDepth: 10000, maxMove: 0.01 }
}

const getAraArbLimit = (hargaBefore) => {
  if (hargaBefore < 200) return 0.35
  if (hargaBefore <= 5000) return 0.25
  return 0.20
}

const updateMarketPrice = (item) => {
  if (!item || !item.harga || item.harga <= 1) return

  const marketCapHarga = (item.marketcap || 0) * item.harga
  const { baseDepth, maxMove } = getMarketDepth(marketCapHarga)
  const araArbPercent = getAraArbLimit(item.hargaBefore || item.harga)
  const basePrice = item.hargaBefore || item.harga
  const araPrice = Math.round(basePrice * (1 + araArbPercent))
  const arbPrice = Math.max(1, Math.round(basePrice * (1 - araArbPercent)))

  const noise = () => (Math.random() - 0.5) * 0.4
  let bidVolume = baseDepth * (1 + noise()) + (item.bidVolume || 0)
  let offerVolume = baseDepth * (1 + noise()) + (item.offerVolume || 0)

  const buyPressure = item.volumeBuy || 0
  const sellPressure = item.volumeSell || 0
  offerVolume = Math.max(1, offerVolume - buyPressure)
  bidVolume = Math.max(1, bidVolume - sellPressure)

  const totalVolume = bidVolume + offerVolume
  const netPressure = totalVolume > 0 ? (bidVolume - offerVolume) / totalVolume : 0

  let tradeBias = 0
  if (item.lastTradeType === "buy") tradeBias = 0.15
  else if (item.lastTradeType === "sell") tradeBias = -0.15

  const signal = netPressure + tradeBias

  let absorptionMultiplier = 1
  if (buyPressure > baseDepth * 0.5 && signal > 0) {
    absorptionMultiplier = 1.5
  } else if (sellPressure > baseDepth * 0.5 && signal < 0) {
    absorptionMultiplier = 1.5
  }

  if (typeof item.momentum !== "number") item.momentum = 0
  item.momentum += signal * 10
  item.momentum = Math.max(-100, Math.min(100, item.momentum))
  item.momentum *= 0.9

  let movePercent = 0
  const momentumFactor = 1 + Math.abs(item.momentum) / 200

  if (signal > 0.3) {
    movePercent = (0.005 + Math.random() * (maxMove - 0.005)) * momentumFactor * absorptionMultiplier
  } else if (signal < -0.3) {
    movePercent = -(0.005 + Math.random() * (maxMove - 0.005)) * momentumFactor * absorptionMultiplier
  } else if (Math.abs(signal) > 0.15) {
    movePercent = (signal > 0 ? 1 : -1) * Math.random() * maxMove * 0.3 * momentumFactor
  } else {
    movePercent = (Math.random() - 0.5) * maxMove * 0.15
  }

  let priceChange = Math.round(item.harga * movePercent)
  if (priceChange === 0 && movePercent !== 0) priceChange = movePercent > 0 ? 1 : -1

  let newPrice = item.harga + priceChange
  newPrice = Math.max(arbPrice, Math.min(araPrice, newPrice))
  if (newPrice > 0) item.harga = newPrice

  const lockThreshold = baseDepth * 0.3
  if (item.harga >= araPrice && offerVolume <= lockThreshold && bidVolume > baseDepth) {
    item.lockStatus = "LOCK_ARA"
  } else if (item.harga <= arbPrice && bidVolume <= lockThreshold && offerVolume > baseDepth) {
    item.lockStatus = "LOCK_ARB"
  } else {
    item.lockStatus = ""
  }

  item.bidVolume = Math.max(0, bidVolume * 0.3)
  item.offerVolume = Math.max(0, offerVolume * 0.3)

  if (item.harga > item.high) item.high = item.harga
  if (item.harga < item.low || item.low === undefined || item.low === 0) item.low = item.harga

  if (!item.chart) item.chart = {}
  if (item.chartNow) {
    item.chart[item.chartNow] = [item.open, item.high, item.low, item.harga]
  }
}

export async function updateSaham() {
  const release = await databaseMutex.acquire()
  try {
    if (!global.db?.data?.bots?.saham?.item) return
    const saham = global.db.data.bots.saham.item

    Object.values(saham).forEach((item) => {
      if (!item || !item.harga) return
      updateMarketPrice(item)
    })
  } catch (error) {
    console.error("Error in updateSaham:", error)
  } finally {
    release()
  }
}

export async function updateCrypto() {
  const release = await databaseMutex.acquire()
  try {
    if (!global.db?.data?.bots?.invest?.item) return
    const invest = global.db.data.bots.invest.item

    Object.values(invest).forEach((item) => {
      if (!item || item.harga <= 1) return
      updateMarketPrice(item)
    })
  } catch (error) {
    console.error("Error in updateCrypto:", error)
  } finally {
    release()
  }
}

export async function checkPembayaran(conn) {
  const release = await paymentMutex.acquire()

  try {
    if (!global.db?.data) return
    if (!conn.pembayaran) conn.pembayaran = {}

    for (const userId of Object.keys(conn.pembayaran)) {
      try {
        const userData = global.db.data.users[userId]
        if (!userData) continue

        const name = await conn.getName(userId)

        const payment = conn.pembayaran[userId]
        if (!payment) continue

        const { key: chatKey, chat, type, refID, code, produk, harga, number, time, expired } = payment

        const transaksi = global.db.data.bots.transaksi[refID]
        if (!transaksi || transaksi.status !== "settlement") continue

        if (PRODUCT_TYPES.PANELPPJ.test(code)) {
          await processPanelPPJ(conn, userId, name, chat, code, refID, produk, harga, number, chatKey, expired)
        } else if (PRODUCT_TYPES.PREMIUMPPJ.test(code)) {
          await processPremiumPPJ(conn, userId, name, chat, code, refID, produk, harga, number, chatKey, expired)
        } else if (PRODUCT_TYPES.PANEL.test(code)) {
          await processPanelPurchase(conn, userId, name, chat, code, number, refID, produk, harga, chatKey, expired)
        } else if (PRODUCT_TYPES.LIMIT.test(code)) {
          await processLimitPurchase(conn, userId, name, chat, code, refID, produk, harga, chatKey, expired)
        } else if (PRODUCT_TYPES.SEWAPPJ.test(code)) {
          await processSewaPPJ(conn, userId, name, chat, code, refID, produk, harga, number, chatKey, expired)
        } else if (PRODUCT_TYPES.PREMIUM.test(code)) {
          await processPremiumPurchase(conn, userId, name, chat, code, refID, produk, harga, chatKey, expired, time)
        } else if (PRODUCT_TYPES.DONATION.test(type) || PRODUCT_TYPES.DEPOSIT.test(type)) {
          await processDonationOrDeposit(conn, userId, name, chat, type, refID, harga, chatKey, expired, time)
        } else {
          await processDigitalOrder(conn, userId, name, chat, code, refID, produk, harga, number, chatKey, expired)
        }
      } catch (error) {
        console.error(`Error processing payment for user ${userId}:`, error)
      }
    }
  } catch (error) {
    console.error("Error in checkPembayaran:", error)
  } finally {
    release()
  }
}

export async function cekSaldoDG() {
  try {
    if (!global.db?.data) return
    const result = await cekSaldo()
    const bot = global.db.data.bots
    const deposit = result.data.deposit

    if (!isNumber(deposit)) {
      console.error("Invalid deposit value from cekSaldo")
      return
    }

    if (deposit <= LOW_BALANCE_THRESHOLD && !bot.cekSaldoDG) {
      const owner = global.config.owner[0][0] + "@s.whatsapp.net"
      const caption = ["*Halo Owner!*", "", `*🪙 Saldo* : Rp ${toRupiah(deposit)}`, `*📆 Tanggal* : ${formattedDate(Date.now())}`, `*📛 Status* : Saldo Deposit Kurang Dari Rp 10.000`, "", "*Silahkan Top Up Saldo Deposit Anda!*"].join("\n")

      await conn.reply(owner, caption, null)
      bot.cekSaldoDG = true
    } else if (deposit > LOW_BALANCE_THRESHOLD && bot.cekSaldoDG) {
      bot.cekSaldoDG = false
    }

    console.log(`Saldo Deposit Digiflazz: Rp ${toRupiah(deposit)}`)
  } catch (error) {
    console.error("Error in cekSaldoDG:", error)
  }
}

export async function openAndCloseGC(conn) {
  try {
    if (!global.db?.data) return
    const time = moment.tz(process.env.TIMEZONE).format("HH:mm")

    for (let key of groups(conn)) {
      try {
        const chat = global.db.data.chats[key]
        if (!chat) continue

        const startTime = moment.tz(process.env.TIMEZONE)

        if (chat.opentime && chat.opentime !== "") {
          const endTime = moment.tz(chat.opentime, "HH:mm", process.env.TIMEZONE)
          const diffInMinutes = endTime.diff(startTime, "minutes")
          if (diffInMinutes === 5) {
            await conn.reply(key, "Group akan segera dibuka, dalam 5 menit lagi", null)
          }
          if (time === chat.opentime) {
            await conn.reply(key, `Group dibuka karena sudah jam ${chat.opentime} ${chat.closetime ? `dan akan tutup pukul ${chat.closetime}` : ""}`.trim())
            await conn.groupSettingUpdate(key, "not_announcement")
            continue
          }
        }
        if (chat.closetime && chat.closetime !== "") {
          const endTime = moment.tz(chat.closetime, "HH:mm", process.env.TIMEZONE)
          const diffInMinutes = endTime.diff(startTime, "minutes")
          if (diffInMinutes === 5) {
            await conn.reply(key, "Group akan segera ditutup, dalam 5 menit lagi", null)
          }
          if (time === chat.closetime) {
            await conn.reply(key, `Group ditutup karena sudah jam ${chat.closetime} ${chat.opentime ? `dan akan dibuka pukul ${chat.opentime}` : ""}`.trim())
            await conn.groupSettingUpdate(key, "announcement")
          }
        }
      } catch (err) {
        console.error(`Error in openAndCloseGC for ${key}:`, err)
      }

      await delay(RATE_LIMIT_DELAY)
    }
  } catch (error) {
    console.error("Error in openAndCloseGC:", error)
  }
}

export async function cekExpiredPanel() {
  const conn = global.conn
  if (!global.db?.data) return
  const bot = global.db.data.bots
  const panelData = bot.panel

  if (!panelData || panelData.length === 0) return

  const accountsToDelete = []

  try {
    for (let i = 0; i < panelData.length; i++) {
      const account = panelData[i]
      const serversToDelete = []

      for (let j = 0; j < (account.servers || []).length; j++) {
        const server = account.servers[j]
        const { expired, serverName, reminder, serverId } = server

        const timeLeft = expired - Date.now()
        const oneDayInMs = MILLISECONDS_PER_DAY

        if (timeLeft > oneDayInMs && reminder) {
          server.reminder = false
        }

        if (timeLeft <= oneDayInMs && timeLeft > 0 && !reminder) {
          server.reminder = true

          const reminderMsg = ["*PANEL EXPIRED REMINDER*", "", `*Server Name:* ${serverName}`, `*Username:* ${account.username}`, "", "*Akan dihapus dalam 24 jam*", "_Jika ingin memperpanjang silahkan ketik !perpanjang_"].join("\n")

          await conn.reply(account.owner, reminderMsg, null)
        }

        if (timeLeft <= 0) {
          const expiredMsg = ["*PANEL EXPIRED*", "", `*Server Name:* ${serverName}`, `*Username:* ${account.username}`, "", "*Server telah dihapus...*"].join("\n")

          try {
            await conn.reply(account.owner, expiredMsg, null)
          } catch (replyError) {
            console.error(`Error sending expired notification for ${serverName}:`, replyError)
          }

          try {
            await panel.deleteServer(serverId)
          } catch (deleteError) {
            const is404 = deleteError?.message?.includes("404") || deleteError?.status === 404
            if (!is404) {
              console.error(`Error deleting server ${serverName} (${serverId}):`, deleteError)
            }
          }

          serversToDelete.push(j)
        }
      }

      for (let j = serversToDelete.length - 1; j >= 0; j--) {
        account.servers.splice(serversToDelete[j], 1)
      }

      if (account.servers.length === 0) {
        try {
          await panel.deleteUser(account.id)
        } catch (deleteError) {
          const is404 = deleteError?.message?.includes("404") || deleteError?.status === 404
          if (!is404) {
            console.error(`Error deleting panel user ${account.username}:`, deleteError)
          }
        }
        accountsToDelete.push(i)
      }
    }

    for (let i = accountsToDelete.length - 1; i >= 0; i--) {
      panelData.splice(accountsToDelete[i], 1)
    }
  } catch (error) {
    console.error("Error in cekPanel:", error)
  }
}

export async function checkPengingat(conn) {
  try {
    if (!conn?.user?.jid || !global.db?.data?.settings) return
    const settings = global.db.data.settings[conn.user.jid]
    if (!settings?.reminder) return

    const reminder = settings.reminder
    const now = Date.now()

    for (const [userId, reminders] of Object.entries(reminder)) {
      if (!Array.isArray(reminders) || reminders.length === 0) continue

      for (const r of reminders) {
        if (r.sudahDikirim) continue

        try {
          if (r.lebihAwal > 0 && !r.sudahDikirimAwal) {
            const tanggalAwal = r.tanggal - r.lebihAwal * 86400000
            if (now >= tanggalAwal) {
              const caption = [`*🔔 Pengingat!*`, ``, `Halo, *${r.lebihAwal} hari lagi* ${r.pesan} nih!`, ``, `_Pengingat utama akan dikirim pada tanggal yang ditentukan_`].join("\n")

              await conn.reply(userId, caption, null).catch(() => {})
              r.sudahDikirimAwal = true
            }
          }

          if (now >= r.tanggal) {
            const caption = [`*🔔 Pengingat!*`, ``, `Halo, hari ini *${r.pesan}* nih!`, ``, `_Semoga harimu menyenangkan!_`].join("\n")

            await conn.reply(userId, caption, null).catch(() => {})
            r.sudahDikirim = true
          }
        } catch (e) {
          console.error(`Error sending pengingat to ${userId}:`, e)
        }
      }

      reminder[userId] = reminders.filter((r) => !r.sudahDikirim)
    }
  } catch (error) {
    console.error("Error in checkPengingat:", error)
  }
}

export { getTransactionImage as imageTransaksi, getTransactionCaption as getCaption } from "./transaksi.js"
