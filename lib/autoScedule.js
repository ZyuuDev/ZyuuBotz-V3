import axios from "axios"
import moment from "moment-timezone"
import fs from "fs"
import path from "path"
import os from "os"
import archiver from "archiver"
import { readdirSync, rmSync } from "fs"
import { Mutex } from "async-mutex"
import { groups, delay, isNumber, toRupiah, capitalize } from "./func.js"
import { cekSaldo } from "./digiflazz.js"
import createAzanImage from "./createAzanImage.js"
import Helper from "./helper.js"
import Panel from "./panel.js"
import { formattedDate, processPanelPurchase, processDigitalOrder, processLimitPurchase, processPanelPPJ, processPremiumPPJ, processSewaPPJ, processPremiumPurchase, processDonationOrDeposit, databaseMutex, PRODUCT_TYPES } from "./transaksi.js"

const TIMEZONE = process.env.TIMEZONE
const MILLISECONDS_PER_DAY = process.env.MILLISECONDS_PER_DAY
const TEMP_FILE_MAX_AGE = 1000 * 60 * 5
const LOW_BALANCE_THRESHOLD = 10000
const RATE_LIMIT_DELAY = 1000

const panel = new Panel()
const paymentMutex = new Mutex()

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

        // Reset currentPrayer jika waktu sekarang sudah tidak cocok dengan prayer yang tersimpan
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
          const { reminders } = JSON.parse(fs.readFileSync("./json/reminders.json"))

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

export async function checkPembayaran(conn) {
  const release = await paymentMutex.acquire()

  try {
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
            await panel.deleteServer(serverId)
            serversToDelete.push(j)
          } catch (deleteError) {
            console.error(`Error deleting server ${serverName} (${serverId}):`, deleteError)
          }
        }
      }

      // Remove expired servers in reverse order
      for (let j = serversToDelete.length - 1; j >= 0; j--) {
        account.servers.splice(serversToDelete[j], 1)
      }

      // If account has no servers left, delete the Pterodactyl user and mark for removal
      if (account.servers.length === 0) {
        try {
          await panel.deleteUser(account.id)
          accountsToDelete.push(i)
        } catch (deleteError) {
          console.error(`Error deleting panel user ${account.username}:`, deleteError)
        }
      }
    }

    // Remove empty accounts in reverse order
    for (let i = accountsToDelete.length - 1; i >= 0; i--) {
      panelData.splice(accountsToDelete[i], 1)
    }
  } catch (error) {
    console.error("Error in cekPanel:", error)
  }
}

export async function checkPengingat(conn) {
  try {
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
