import axios from "axios"
import moment from "moment-timezone"
import fs from "fs"
import path from "path"
import os from "os"
import archiver from "archiver"
import { readdirSync, rmSync } from "fs"
import { Mutex } from "async-mutex"

import { otakudesu } from "./scrape.js"
import { cekSaldo, orderProduk } from "./digiflazz.js"
import createAzanImage from "./createAzanImage.js"
import Helper from "./helper.js"
import Panel from "./panel.js"

const TIMEZONE = process.env.TIMEZONE
const MILLISECONDS_PER_DAY = process.env.MILLISECONDS_PER_DAY
const TEMP_FILE_MAX_AGE = 1000 * 60 * 5
const LOW_BALANCE_THRESHOLD = 10000
const MAX_RETRY_ATTEMPTS = 60
const RATE_LIMIT_BATCH_SIZE = 5
const RATE_LIMIT_DELAY = 1000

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

const TRANSACTION_STATUS = {
  PENDING: "Pending",
  SUCCESS: "Sukses",
  FAILED: "Gagal",
}

const panel = new Panel()
let panelPrice = []

try {
  panelPrice = JSON.parse(fs.readFileSync("./json/panelPrice.json", "utf-8"))
} catch (error) {
  console.error("Error loading panelPrice.json:", error)
}

const paymentMutex = new Mutex()
const databaseMutex = new Mutex()

export const generateRandom = (length = 4, type = "alphanumeric") => {
  const types = {
    number: "0123456789",
    letter: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
    alphanumeric: "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789",
    lowercase: "abcdefghijklmnopqrstuvwxyz0123456789",
  }

  const chars = types[type] || types.alphanumeric
  return Array.from({ length }, () => chars.charAt(Math.floor(Math.random() * chars.length))).join("")
}

export const toRupiah = (number) => {
  if (!isNumber(number)) return "0"
  return new Intl.NumberFormat("id-ID").format(number)
}

export const generateRefID = () => {
  return "ry-" + Math.random().toString(36).substr(2, 9) + Date.now().toString(36)
}

export const formattedDate = (ms) => {
  if (!isNumber(ms)) return moment().tz(TIMEZONE).format("DD/MM/YYYY")
  return moment(ms).tz(TIMEZONE).format("DD/MM/YYYY")
}

export const capitalize = (word) => {
  if (!word || typeof word !== "string") return ""
  return word.charAt(0).toUpperCase() + word.slice(1)
}

export const msToTime = (ms) => {
  if (!isNumber(ms) || ms < 0) return "0d 0h 0m 0s"

  const seconds = parseInt((ms / 1000) % 60)
  const minutes = parseInt((ms / (1000 * 60)) % 60)
  const hours = parseInt((ms / (1000 * 60 * 60)) % 24)
  const days = parseInt(ms / (1000 * 60 * 60 * 24))

  return `${days}d ${hours}h ${minutes}m ${seconds}s`
}

export const wish = () => {
  const hour = parseInt(moment.tz(TIMEZONE).format("HH"))

  if (hour >= 0 && hour < 4) return "Selamat Malam"
  if (hour >= 4 && hour < 11) return "Selamat Pagi"
  if (hour >= 11 && hour < 15) return "Selamat Siang"
  if (hour >= 15 && hour < 18) return "️Selamat Sore"
  return "Selamat Malam"
}

export const isNumber = (x) => typeof x === "number" && !isNaN(x) && isFinite(x)

export const delay = (ms) => (isNumber(ms) && ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve())

export const sanitizePath = (filePath) => {
  return path.normalize(filePath).replace(/^(\.\.(\/|\\|$))+/, "")
}

const chunkArray = (array, size) => {
  const chunks = []
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size))
  }
  return chunks
}

export const parseValidInteger = (value, min = 0, max = Infinity) => {
  const parsed = parseInt(value, 10)
  if (isNaN(parsed) || !Number.isInteger(parsed) || parsed < min || parsed > max) {
    return null
  }
  return parsed
}

const getTransactionImage = (status) => {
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

const getTransactionCaption = (status, refID, produk, harga, sn = null) => {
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

const handleTransactionError = async (error, conn, user, refID, harga) => {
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
  } catch (error) {
    console.error("❌ Error in resetAll:", error)
  } finally {
    release()
  }
}

export async function resetCryptoPrice() {
  const release = await databaseMutex.acquire()
  try {
    const invest = global.db.data.bots.invest.item
    Object.values(invest).forEach((item) => {
      item.hargaBefore = item.harga
    })
  } catch (error) {
    console.error("Error in resetCryptoPrice:", error)
  } finally {
    release()
  }
}

export async function resetSahamPrice() {
  const release = await databaseMutex.acquire()
  try {
    const saham = global.db.data.bots.saham.item
    Object.values(saham).forEach((item) => {
      item.hargaBefore = item.harga
    })
  } catch (error) {
    console.error("Error in resetSahamPrice:", error)
  } finally {
    release()
  }
}

export async function newChartSaham() {
  const release = await databaseMutex.acquire()
  try {
    const saham = global.db.data.bots.saham.item
    const now = Date.now()

    Object.values(saham).forEach((item) => {
      item.volumeSell = 0
      item.open = item.harga
      item.high = item.harga
      item.low = item.harga
      if (!item.chart) item.chart = {}
      item.chart[now] = [item.harga, item.harga, item.harga, item.harga]
      item.chartNow = now
    })
  } catch (error) {
    console.error("Error in newChartSaham:", error)
  } finally {
    release()
  }
}

export async function resetVolumeSaham() {
  const release = await databaseMutex.acquire()
  try {
    const saham = global.db.data.bots.saham.item
    Object.values(saham).forEach((item) => {
      item.volumeBuy = 0
      item.volumeSell = 0
    })
  } catch (error) {
    console.error("Error in resetVolumeSaham:", error)
  } finally {
    release()
  }
}

export async function newChartCrypto() {
  const release = await databaseMutex.acquire()
  try {
    const invest = global.db.data.bots.invest.item
    const now = Date.now()

    Object.values(invest).forEach((item) => {
      item.open = item.harga
      item.high = item.harga
      item.low = item.harga
      if (!item.chart) item.chart = {}
      item.chart[now] = [item.harga, item.harga, item.harga, item.harga]
      item.chartNow = now
    })
  } catch (error) {
    console.error("Error in newChartCrypto:", error)
  } finally {
    release()
  }
}

export async function resetVolumeCrypto() {
  const release = await databaseMutex.acquire()
  try {
    const invest = global.db.data.bots.invest.item
    Object.values(invest).forEach((item) => {
      item.volumeBuy = 0
      item.volumeSell = 0
    })
  } catch (error) {
    console.error("Error in resetVolumeCrypto:", error)
  } finally {
    release()
  }
}

export function clearMemory() {
  try {
    if (conn.spam) conn.spam = {}
    if (conn.khodam) conn.khodam = {}

    const bot = global.db.data.bots
    const oneDayAgo = Date.now() - MILLISECONDS_PER_DAY

    if (bot.replyText) {
      Object.keys(bot.replyText).forEach((id) => {
        if (bot.replyText[id]?.time < oneDayAgo) {
          delete bot.replyText[id]
        }
      })
    }
  } catch (error) {
    console.error("Error in clearMemory:", error)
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

export async function Backup() {
  try {
    const setting = global.db.data.settings[conn.user.jid]
    if (!setting.backup) return

    readdirSync("./")
      .filter((v) => /backupsc/i.test(v))
      .forEach((f) => {
        try {
          rmSync(`./${f}`)
        } catch (error) {
          console.error(`Error removing backup ${f}:`, error)
        }
      })

    const filename = `backupsc-${moment.tz(TIMEZONE).format("DD-MM-YYYY-HH-mm-ss")}.zip`
    const output = fs.createWriteStream(filename)
    const archive = archiver("zip", { zlib: { level: 9 } })
    const owner = global.config.owner[0][0] + "@s.whatsapp.net"

    output.on("close", async () => {
      try {
        await conn.sendFile(owner, filename, filename, "")
        fs.unlinkSync(filename)
      } catch (error) {
        console.error("Error sending backup:", error)
      }
    })

    archive.on("error", (err) => {
      console.error("Archive error:", err)
    })

    archive.pipe(output)

    const excludeFolders = ["node_modules", "tmp", "sessions"]
    archive.glob("**/*", {
      cwd: "./",
      ignore: excludeFolders.map((dir) => `${dir}/**`),
    })

    await archive.finalize()
  } catch (error) {
    console.error("Error in Backup:", error)
  }
}

export async function OtakuNews() {
  try {
    const chat = global.db.data.chats
    const bot = global.db.data.bots
    const data = await otakudesu.ongoing()

    if (!Array.isArray(data) || data.length === 0) {
      console.error("No ongoing anime found")
      return
    }

    if (data[0].title === bot.otakuNow) return

    bot.otakuNow = data[0].title

    const groups = Object.entries(conn.chats)
      .filter(([jid, chat]) => jid.endsWith("@g.us") && chat.isChats)
      .map((v) => v[0])

    const { status, total_eps, duration, studio, genre, synopsis } = await otakudesu.detail(data[0].link)

    const chunks = chunkArray(groups, RATE_LIMIT_BATCH_SIZE)

    for (const chunk of chunks) {
      await Promise.all(
        chunk.map(async (groupId) => {
          try {
            if (!chat[groupId].otakuNews) return

            chat[groupId].otakuNow = data[0].title

            const caption = ["*Otakudesu Update!*", "", `Name : ${data[0].title} ( ${data[0].episode} )`, `Status : ${status}`, `Total Episode : ${total_eps}`, `Durasi : ${duration}`, `Studio : ${studio}`, `Genre : ${genre}`, synopsis ? `\nSinopsis :\n${synopsis}` : ""].filter(Boolean).join("\n").trim()

            await conn.sendFile(groupId, data[0].image, null, caption, null)
          } catch (error) {
            console.error(`Error sending to group ${groupId}:`, error)
          }
        })
      )
      await delay(RATE_LIMIT_DELAY)
    }
  } catch (error) {
    console.error("Error in OtakuNews:", error.message)
  }
}

export async function checkGempa(conn) {
  try {
    const chat = global.db.data.chats
    const bot = global.db.data.bots

    const response = await axios.get("https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json", {
      timeout: 10000,
    })
    const gempa = response.data.Infogempa.gempa

    if (gempa.DateTime === bot.gempaDateTime) return

    bot.gempaDateTime = gempa.DateTime

    const groups = Object.entries(conn.chats)
      .filter(([jid, chat]) => jid.endsWith("@g.us") && chat.isChats)
      .map((v) => v[0])

    const chunks = chunkArray(groups, RATE_LIMIT_BATCH_SIZE)

    for (const chunk of chunks) {
      await Promise.all(
        chunk.map(async (groupId) => {
          try {
            if (!chat[groupId].notifgempa) return
            if (gempa.DateTime === chat[groupId].gempaDateTime) return

            chat[groupId].gempaDateTime = gempa.DateTime

            const caption = ["*BMKG Notif Gempa!*", "", `Koordinat: ${gempa.Coordinates}`, `Magnitude: ${gempa.Magnitude}`, `Kedalaman: ${gempa.Kedalaman}`, "", `_Wilayah: ${gempa.Wilayah}, Potensi: ${gempa.Potensi}_`, "", `_Dihimbau untuk warga yang berada di wilayah *${gempa.Dirasakan}* untuk selalu berhati-hati!_`].join("\n").trim()

            const imageBuffer = await conn.getFile("https://data.bmkg.go.id/DataMKG/TEWS/" + gempa.Shakemap)
            await conn.sendFile(groupId, imageBuffer.data, "map.jpg", caption, false)
          } catch (error) {
            console.error(`Error sending gempa notification to ${groupId}:`, error)
          }
        })
      )
      await delay(RATE_LIMIT_DELAY)
    }
  } catch (error) {
    console.error("Error in checkGempa:", error.message)
  }
}

export async function checkSholat(conn) {
  try {
    const groups = Object.entries(conn.chats)
      .filter(([jid, chat]) => jid.endsWith("@g.us") && chat.isChats)
      .map((v) => v[0])

    const nowMoment = moment().tz(TIMEZONE)
    const now = nowMoment.format("HH:mm")

    const chunks = chunkArray(groups, RATE_LIMIT_BATCH_SIZE)

    for (const chunk of chunks) {
      await Promise.all(
        chunk.map(async (groupId) => {
          try {
            const chatData = global.db.data.chats[groupId]
            if (!chatData) return

            const { notifAdzan, notifSholat } = chatData
            if (!notifAdzan || !notifSholat) return

            const { kota, jadwalSholat, currentPrayer } = notifSholat

            for (const [jadwal, waktu] of Object.entries(jadwalSholat)) {
              if (waktu !== now || currentPrayer === jadwal) continue

              notifSholat.currentPrayer = jadwal

              const isDhuhaOrImsak = /dhuha|imsak/i.test(jadwal)
              const title = isDhuhaOrImsak ? `Waktu ${capitalize(jadwal)} Sudah Tiba!` : `Adzan ${capitalize(jadwal)} Sudah Berkumandang!`

              await createAzanImage(title, `Untuk Wilayah ${kota}`)

              const thumbnail = fs.readFileSync("./media/adzan.png")
              const { reminders } = JSON.parse(fs.readFileSync("./json/reminders.json"))

              const caption = [`*${title}*`, "", `Wilayah: *${kota}*`, `Waktu: *${now}*`, "", reminders[Math.floor(Math.random() * reminders.length)].message].join("\n")

              await conn.adReply(groupId, caption, title, `Untuk Wilayah ${kota}`, thumbnail, global.config.website, false)
            }
          } catch (err) {
            console.error(`Error checking sholat for ${groupId}:`, err)
          }
        })
      )

      await delay(RATE_LIMIT_DELAY)
    }
  } catch (error) {
    console.error("Error in checkSholat:", error)
  }
}

export async function checkSewa(conn) {
  try {
    const chat = global.db.data.chats
    const now = Date.now()
    const expiredGroups = Object.keys(chat).filter((id) => chat[id].expired > 0 && now > chat[id].expired)

    for (const groupId of expiredGroups) {
      try {
        const ownerList = global.config.owner.map(([jid, name]) => `Name : ${name}\nwa.me/${jid}`).join("\n\n")

        await conn.reply(groupId, `Waktunya *${conn.user.name}* Untuk Meninggalkan Group\n\n` + `_Jika ingin Sewa lagi, silahkan hubungi owner!_\n\n${ownerList}`, null)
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

const calculateRiseProbability = (marketCapHarga, thresholds) => {
  for (const { max, rise } of thresholds) {
    if (marketCapHarga <= max) return [...rise]
  }
  return [...thresholds[thresholds.length - 1].rise]
}

const updateVolumeProbability = (item) => {
  if (!item.rise || !Array.isArray(item.rise)) {
    item.rise = ["stay"]
    return
  }

  const volNaik = item.rise.filter((v) => v === "naik").length
  const volTurun = item.rise.filter((v) => v === "turun").length
  const volBuy = item.volumeBuy && item.open ? (30 / 100) * item.volumeBuy * item.open : 0
  const volSell = item.volumeSell && item.open ? (20 / 100) * item.volumeSell * item.open : 0

  if (item.volumeBuy - item.volumeSell > volBuy && volNaik === 1) {
    item.rise.push("naik")
  } else if (item.volumeSell - item.volumeBuy > volSell && volTurun === 1) {
    item.rise.push("turun")
  } else if (item.volumeBuy - item.volumeSell < volBuy && volNaik === 2) {
    item.rise = item.rise.filter((v) => v !== "naik")
  } else if (item.volumeSell - item.volumeBuy < volSell && volTurun === 2) {
    item.rise = item.rise.filter((v) => v !== "turun")
  }
}

const updateItemPrice = (item, persen) => {
  if (!item.rise || item.rise.length === 0) return

  const isPersen = persen[Math.floor(Math.random() * persen.length)]
  let onePercent = Math.round(item.harga * isPersen)
  const isRise = item.rise[Math.floor(Math.random() * item.rise.length)]

  if (onePercent < 1) onePercent = 1

  if (isRise === "naik") {
    item.harga += onePercent
  } else if (isRise === "turun" && item.harga - onePercent > 0) {
    item.harga -= onePercent
  }

  if (item.harga > item.high) item.high = item.harga
  if (item.harga < item.low || item.low === undefined) item.low = item.harga

  if (!item.chart) item.chart = {}
  if (item.chartNow) {
    item.chart[item.chartNow] = [item.open, item.high, item.low, item.harga]
  }
}

export async function updateSaham() {
  const release = await databaseMutex.acquire()
  try {
    const saham = global.db.data.bots.saham.item
    const persen = [0.01, 0.02]
    const thresholds = [
      { max: 500000000000, rise: ["naik", "stay", "stay", "stay", "turun"] },
      { max: 1000000000000, rise: ["naik", "stay", "stay", "stay", "stay", "turun"] },
      { max: 10000000000000, rise: ["naik", "stay", "stay", "stay", "stay", "stay", "turun"] },
      { max: Infinity, rise: ["naik", "stay", "stay", "stay", "stay", "stay", "stay", "turun"] },
    ]

    Object.values(saham).forEach((item) => {
      if (!item || !item.harga || !item.marketcap) return

      const marketCapHarga = item.marketcap * item.harga
      item.rise = calculateRiseProbability(marketCapHarga, thresholds)
      updateVolumeProbability(item)
      updateItemPrice(item, persen)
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
    const invest = global.db.data.bots.invest.item
    const persen = [0.01, 0.02]
    const thresholds = [
      { max: 200000000000, rise: ["naik", "stay", "stay", "turun"] },
      { max: 500000000000, rise: ["naik", "stay", "stay", "stay", "turun"] },
      { max: 1000000000000, rise: ["naik", "stay", "stay", "stay", "stay", "turun"] },
      { max: 10000000000000, rise: ["naik", "stay", "stay", "stay", "stay", "stay", "turun"] },
      { max: Infinity, rise: ["naik", "stay", "stay", "stay", "stay", "stay", "stay", "turun"] },
    ]

    Object.values(invest).forEach((item) => {
      if (!item || item.harga <= 1 || !item.marketcap) return

      const marketCapHarga = item.marketcap * item.harga
      item.rise = calculateRiseProbability(marketCapHarga, thresholds)
      updateVolumeProbability(item)
      updateItemPrice(item, persen)
    })
  } catch (error) {
    console.error("Error in updateCrypto:", error)
  } finally {
    release()
  }
}

const processPanelPurchase = async (conn, user, name, chat, code, number, refID, produk, harga, chatKey, expired) => {
  try {
    const panelCode = parseValidInteger(code.replace("panel", ""), 0, 999)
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

    global.db.data.bots.panel.push({
      id: panelUser.attributes.id,
      username: panelUser.attributes.username,
      password: randomPassword,
      owner: number + "@s.whatsapp.net",
      serverId: serverData.attributes.id,
      serverName: panelData.title,
      created: Date.now(),
      expired: expiredPanel,
    })

    const caption = getTransactionCaption(TRANSACTION_STATUS.SUCCESS, refID, produk, harga, "")
    const image = getTransactionImage(TRANSACTION_STATUS.SUCCESS)

    await conn.adReply(chat, caption, `Halo ${name}, ${wish()}`, global.config.watermark, image, global.config.website, null)
    conn.sendMessage(chat, { delete: chatKey })

    await conn.reply(chat, `Panel berhasil dibuat, cek private chat.`)
    await conn.reply(number + "@s.whatsapp.net", ["*Panel Account*", "", `Username: ${panelUser.attributes.username}`, `Password: ${randomPassword}`, "", `Link Panel:`, process.env.PANEL_API_URL].join("\n"))

    await delay(1000)

    await notifyOwner(conn, "Berhasil", produk, harga)
    await addTransactionHistory(user, true, refID, harga, produk)

    if (expired) clearTimeout(expired)
    delete conn.pembayaran[user]
  } catch (error) {
    console.error("Error in processPanelPurchase:", error)
    await handleTransactionError(error, conn, user, refID, harga)
  }
}

const processDigitalOrder = async (conn, user, name, chat, code, refID, produk, harga, number, chatKey, expired) => {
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
    await handleTransactionError(error, conn, user, refID, harga)
  }
}

const processLimitPurchase = async (conn, user, name, chat, code, refID, produk, harga, chatKey, expired) => {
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
    await handleTransactionError(error, conn, user, refID, harga)
  }
}

const processPanelPPJ = async (conn, user, name, chat, code, refID, produk, harga, number, chatKey, expired) => {
  try {
    const bot = global.db.data.bots

    const panelId = parseValidInteger(code.replace("panelppj", ""), 1, 999)

    const panelData = bot.panel.find((p) => p.id == panelId)
    if (!panelData) {
      throw new Error("Panel data not found")
    }

    const caption = getTransactionCaption(TRANSACTION_STATUS.SUCCESS, refID, produk, harga, "")
    const image = getTransactionImage(TRANSACTION_STATUS.SUCCESS)

    await conn.adReply(chat, caption, `Halo ${name}, ${wish()}`, global.config.watermark, image, global.config.website, null)

    conn.sendMessage(chat, { delete: chatKey })

    await delay(1000)

    await notifyOwner(conn, "Berhasil", produk, harga)

    const jumlahHari = MILLISECONDS_PER_DAY * 30
    const now = Date.now()
    const currentExpired = panelData.expired || 0

    panelData.expired = now < currentExpired ? currentExpired + jumlahHari : now + jumlahHari

    await addTransactionHistory(user, true, refID, harga, produk)

    if (expired) clearTimeout(expired)
    delete conn.pembayaran[user]
  } catch (error) {
    console.error("Error in processGroupExtension:", error)
    await handleTransactionError(error, conn, user, refID, harga)
  }
}

const processPremiumPPJ = async (conn, user, name, chat, code, refID, produk, harga, number, chatKey, expired) => {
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
    await handleTransactionError(error, conn, user, refID, harga)
  }
}

const processSewaPPJ = async (conn, user, name, chat, code, refID, produk, harga, number, chatKey, expired) => {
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
    await handleTransactionError(error, conn, user, refID, harga)
  }
}

const processPremiumPurchase = async (conn, user, name, chat, code, refID, produk, harga, chatKey, expired, time) => {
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
    await handleTransactionError(error, conn, user, refID, harga)
  }
}

const processDonationOrDeposit = async (conn, user, name, chat, type, refID, harga, chatKey, expired, time) => {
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
    await handleTransactionError(error, conn, user, refID, harga)
  }
}

export async function checkPembayaran(conn) {
  const release = await paymentMutex.acquire()

  try {
    if (!conn.pembayaran) conn.pembayaran = {}

    for (const userId of Object.keys(conn.pembayaran)) {
      try {
        const userData = global.db.data.users[userId]
        if (!userData) continue

        const name = userData.registered ? userData.name : await conn.getName(userId)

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
    const now = moment().tz(TIMEZONE)

    const groups = Object.entries(conn.chats)
      .filter(([jid, chat]) => jid.endsWith("@g.us") && chat?.isChats)
      .map(([jid]) => jid)

    for (const groupId of groups) {
      try {
        const chat = global.db.data.chats[groupId]
        if (!chat) continue

        if (chat.opentime) {
          const openTime = moment(chat.opentime, "HH:mm").tz(TIMEZONE)

          openTime.set({
            year: now.year(),
            month: now.month(),
            date: now.date(),
          })

          const diffOpen = openTime.diff(now, "minutes")

          if (diffOpen >= 4 && diffOpen < 5 && !chat.openReminderSent) {
            chat.openReminderSent = true
            await conn.reply(groupId, "⏰ Group akan segera dibuka, 5 menit lagi", null)
          }

          const todayDate = now.format("YYYY-MM-DD")
          const lastOpenDate = chat.lastOpenDate || ""

          if (diffOpen <= 0 && diffOpen > -5 && lastOpenDate !== todayDate) {
            chat.lastOpenDate = todayDate
            chat.closeReminderSent = false

            const msg = chat.closetime ? `✅ Group dibuka (jam ${chat.opentime}) dan akan ditutup pukul ${chat.closetime}` : `✅ Group dibuka (jam ${chat.opentime})`

            await conn.groupSettingUpdate(groupId, "not_announcement")
            await conn.reply(groupId, msg, null)
          }

          if (diffOpen < -60 && chat.openReminderSent) {
            chat.openReminderSent = false
          }
        }

        if (chat.closetime) {
          const closeTime = moment(chat.closetime, "HH:mm").tz(TIMEZONE)

          closeTime.set({
            year: now.year(),
            month: now.month(),
            date: now.date(),
          })

          const diffClose = closeTime.diff(now, "minutes")

          if (diffClose >= 4 && diffClose < 5 && !chat.closeReminderSent) {
            chat.closeReminderSent = true
            await conn.reply(groupId, "⏰ Group akan segera ditutup, 5 menit lagi", null)
          }

          const todayDate = now.format("YYYY-MM-DD")
          const lastCloseDate = chat.lastCloseDate || ""

          if (diffClose <= 0 && diffClose > -5 && lastCloseDate !== todayDate) {
            chat.lastCloseDate = todayDate
            chat.openReminderSent = false

            const msg = chat.opentime ? `🔒 Group ditutup (jam ${chat.closetime}) dan akan dibuka pukul ${chat.opentime}` : `🔒 Group ditutup (jam ${chat.closetime})`

            await conn.groupSettingUpdate(groupId, "announcement")
            await conn.reply(groupId, msg, null)
          }

          if (diffClose < -60 && chat.closeReminderSent) {
            chat.closeReminderSent = false
          }
        }
      } catch (err) {
        console.error(`Error group ${groupId}:`, err)
      }

      await delay(500)
    }
  } catch (err) {
    console.error("openAndCloseGC error:", err)
  }
}

export async function cekExpiredPanel() {
  const conn = global.conn
  const bot = global.db.data.bots
  const panelData = bot.panel

  if (!panelData || panelData.length === 0) return

  const toDelete = []

  try {
    for (let i = 0; i < panelData.length; i++) {
      const data = panelData[i]
      const { expired, owner, serverName, username, reminder, id, serverId } = data

      const timeLeft = expired - Date.now()
      const oneDayInMs = MILLISECONDS_PER_DAY

      if (timeLeft > oneDayInMs && reminder) {
        data.reminder = false
      }

      if (timeLeft <= oneDayInMs && timeLeft > 0 && !reminder) {
        data.reminder = true

        const reminderMsg = ["*⚠️ PANEL EXPIRED REMINDER*", "", `*Server Name:* ${serverName}`, `*Username:* ${username}`, "", "*Akan dihapus dalam 24 jam*", "_Jika ingin memperpanjang silahkan ketik !perpanjang_"].join("\n")

        await conn.reply(owner, reminderMsg, null)
      }

      if (timeLeft <= 0) {
        const expiredMsg = ["*❌ PANEL EXPIRED*", "", `*Server Name:* ${serverName}`, `*Username:* ${username}`, "", "*Panel telah dihapus...*"].join("\n")

        try {
          await conn.reply(owner, expiredMsg, null)

          await panel.deleteServer(serverId)
          await panel.deleteUser(id)

          toDelete.push(i)
        } catch (deleteError) {
          console.error(`Error deleting panel ${username}:`, deleteError)
        }
      }
    }
    for (let i = toDelete.length - 1; i >= 0; i--) {
      panelData.splice(toDelete[i], 1)
    }
  } catch (error) {
    console.error("Error in cekPanel:", error)
  }
}

export { getTransactionImage as imageTransaksi, getTransactionCaption as getCaption }
