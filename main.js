const originalEmit = process.emit
process.emit = function (name, data, ...args) {
  if (name === "warning" && typeof data === "object" && data.message && data.message.includes("NODE_TLS_REJECT_UNAUTHORIZED")) {
    return false
  }
  return originalEmit.apply(process, arguments)
}
import { setupCustomLogger } from "./lib/customLogger.js"
setupCustomLogger()

process.env["NODE_TLS_REJECT_UNAUTHORIZED"] = "0"
import "./config.js"
import { checkEnv } from "./lib/envCheck.js"
import cron from "node-cron"
import { addProduk } from "./lib/digiflazz.js"
import { openAndCloseGC, cekSaldoDG, newChartCrypto, newChartSaham, checkSewa, checkPremium, resetSahamPrice, resetCryptoPrice, resetAll, autoRestockRPG, Backup, resetVolumeSaham, resetVolumeCrypto, checkGempa, updateSaham, clearTmp, updateCrypto, checkSholat, checkPembayaran, checkPengingat, checkBackupSC, checkBackupDB, cleanupOldMarketData } from "./lib/autoScedule.js"
import { spawn } from "child_process"
import lodash from "lodash"
import chalk from "chalk"
import readline from "readline"
import qrcode from "qrcode"
import PhoneNumber from "awesome-phonenumber"
import { makeWASocket, protoType, serialize } from "./lib/simple.js"
import { Low, JSONFile } from "lowdb"
import pino from "pino"
import { mongoDB, mongoDBV2 } from "./lib/mongoDB.js"
import cloudDBAdapter from "./lib/cloudDBAdapter.js"
import { loadPluginFiles, pluginFolder, pluginFilter } from "./lib/plugins.js"
const { useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion, makeCacheableSignalKeyStore } = await import("@whiskeysockets/baileys")
const { chain } = lodash

protoType()
serialize()

global.API = (name, path = "/", query = {}, apikeyqueryname) =>
  (name in global.config.APIs ? global.config.APIs[name] : name) +
  path +
  (query || apikeyqueryname
    ? "?" +
      new URLSearchParams(
        Object.entries({
          ...query,
          ...(apikeyqueryname
            ? {
                [apikeyqueryname]: global.config.APIKeys[name in global.config.APIs ? global.config.APIs[name] : name],
              }
            : {}),
        }),
      )
    : "")

global.timestamp = {
  start: new Date(),
}

let adapter
const dbUri = global.config?.database ?? ""
const dbName = global.config?.nameDB ?? ""

try {
  if (/^https?:\/\//i.test(dbUri)) {
    console.log("Menggunakan cloudDBAdapter")
    adapter = new cloudDBAdapter(dbUri)
  } else if (/^mongodb(\+srv)?:\/\//i.test(dbUri)) {
    console.log(`Menggunakan ${global.config.mongoDBV2 ? "mongoDBV2" : "mongoDB"}`)
    adapter = global.config.mongoDBV2 ? new mongoDBV2(dbUri) : new mongoDB(dbUri)
  } else {
    const filePath = `${dbName ? dbName + "_" : ""}database.json`
    console.log(`Menggunakan file lokal: ${filePath}`)
    adapter = new JSONFile(filePath)
  }

  global.db = new Low(adapter)
  console.success("Inisialisasi database berhasil")
} catch (err) {
  console.error("Gagal menginisialisasi database:", err)
  process.exit(1)
}

global.loadDatabase = async function loadDatabase() {
  if (global.db.READ)
    return new Promise((resolve) =>
      setInterval(async function () {
        if (!global.db.READ) {
          clearInterval(this)
          resolve(global.db.data == null ? global.loadDatabase() : global.db.data)
        }
      }, 1 * 1000),
    )
  if (global.db.data !== null) return
  global.db.READ = true
  await global.db.read().catch(console.error)
  global.db.READ = null
  global.db.data = {
    users: {},
    chats: {},
    stats: {},
    settings: {},
    bots: {},
    ...(global.db.data || {}),
  }
  global.db.chain = chain(global.db.data)
}

loadDatabase()

checkEnv()

const authFile = `${opts._[0] || "sessions"}`
console.info(`Load AuthFile dari ${authFile}\n`)
const { state, saveCreds } = await useMultiFileAuthState(authFile)
const { version, isLatest } = await fetchLatestBaileysVersion()

const connectionOptions = {
  version,
  syncFullHistory: false,
  logger: pino({
    level: "silent",
  }),
  auth: {
    creds: state.creds,
    keys: makeCacheableSignalKeyStore(
      state.keys,
      pino().child({
        level: "silent",
        stream: "store",
      }),
    ),
  },
  generateHighQualityLinkPreview: true,
}

global.conn = makeWASocket(connectionOptions)
conn.isInit = false

const isPairing = opts["pairing"] ? true : opts["qr"] ? false : !!global.config.pairingAuth

function askQuestion(query) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  })
  return new Promise((resolve) => {
    rl.question(query, (answer) => {
      rl.close()
      resolve(answer.trim())
    })
  })
}

async function getValidatedPairingNumber() {
  let number = (opts["pairing-number"] || opts["pairingNumber"] || global.config.pairingNumber || "").toString().replace(/\D/g, "")

  while (!number) {
    console.log(chalk.yellow("Nomor WhatsApp pairing belum ditentukan di config.js"))
    const input = await askQuestion(chalk.cyanBright("Masukkan nomor WhatsApp (contoh: 628xxx): "))
    number = input.replace(/\D/g, "")
    if (!number) {
      console.log(chalk.red("Nomor tidak boleh kosong!"))
    }
  }

  if (number.startsWith("0")) {
    number = "62" + number.slice(1)
  }

  const pn = PhoneNumber("+" + number)
  if (!pn.isValid()) {
    console.log(chalk.yellow(`Peringatan: Format nomor +${number} mungkin tidak valid.`))
  }

  return number
}

async function requestPairing(targetConn, number) {
  if (!number || targetConn.authState.creds.registered) return
  try {
    let code = await targetConn.requestPairingCode(number)
    code = code?.match(/.{1,4}/g)?.join("-") || code
    console.log(chalk.black(chalk.bgGreen(" KODE PAIRING ")), chalk.bold.greenBright(code))
    console.log(chalk.gray("Buka WhatsApp > Perangkat Tertaut > Tautkan dengan nomor telepon, lalu masukkan kode di atas."))
  } catch (err) {
    console.error("Gagal meminta kode pairing:", err)
  }
}

let pairingNumber = ""
if (isPairing && !conn.authState.creds.registered) {
  pairingNumber = await getValidatedPairingNumber()
  setTimeout(async () => {
    await requestPairing(conn, pairingNumber)
  }, 3000)
}

loadPluginFiles(pluginFolder, pluginFilter, {
  logger: conn.logger,
  recursiveRead: true,
}).catch(console.error)

if (!opts["test"]) {
  setInterval(async () => {
    if (global.db.data) await global.db.write().catch(console.error)
  }, 30 * 1000)

  let checkBayar = false
  setInterval(async () => {
    if (checkBayar) return
    try {
      checkBayar = true
      if (global.conn) await checkPembayaran(global.conn).catch(console.error)
    } catch (e) {
      console.error(e)
    } finally {
      checkBayar = false
    }
  }, 10000)

  const cronTimezone = process.env.TIMEZONE || "Asia/Jakarta"

  cron.schedule(
    "0 0 * * *",
    async () => {
      console.log("[CRON] Menjalankan jadwal reset harian dan auto-restock jam 12 malam...")
      setTimeout(
        async () => {
          await resetAll()
          await autoRestockRPG()
          await resetCryptoPrice()
          await resetSahamPrice()
          await resetVolumeSaham()
          await resetVolumeCrypto()
          await cleanupOldMarketData()
        },
        global.config.botKe * 2500 + 20000,
      )
    },
    { scheduled: true, timezone: cronTimezone },
  )

  cron.schedule(
    "0 */5 * * *",
    async () => {
      setTimeout(
        async () => {
          await Backup()
          if (global.features.digiflazz && global.config.botUtama) await addProduk()
        },
        global.config.botKe * 2500 + 15000,
      )
    },
    { scheduled: true, timezone: cronTimezone },
  )

  cron.schedule(
    "0 * * * *",
    async () => {
      setTimeout(
        async () => {
          clearTmp()
          if (global.features.digiflazz && global.config.botUtama) await cekSaldoDG()
          await checkBackupSC(global.conn).catch(console.error)
          await checkBackupDB(global.conn).catch(console.error)
        },
        global.config.botKe * 2500 + 10000,
      )
    },
    { scheduled: true, timezone: cronTimezone },
  )

  cron.schedule(
    "*/5 * * * *",
    async () => {
      setTimeout(
        async () => {
          await updateSaham()
          await newChartCrypto()
          await newChartSaham()
          if (global.conn) await checkGempa(global.conn).catch(console.error)
        },
        global.config.botKe * 2500 + 5000,
      )
    },
    { scheduled: true, timezone: cronTimezone },
  )

  cron.schedule(
    "* * * * *",
    async () => {
      try {
        await updateCrypto()
      } catch (e) { console.error("[CRON] updateCrypto error:", e) }
      try {
        if (global.conn) await checkSewa(global.conn).catch(console.error)
      } catch (e) { console.error("[CRON] checkSewa error:", e) }
      try {
        await checkPremium()
      } catch (e) { console.error("[CRON] checkPremium error:", e) }

      try {
        if (global.conn) await openAndCloseGC(global.conn).catch(console.error)
      } catch (e) { console.error("[CRON] openAndCloseGC error:", e) }
      try {
        if (global.conn) await checkSholat(global.conn).catch(console.error)
      } catch (e) { console.error("[CRON] checkSholat error:", e) }
      try {
        if (global.conn) await checkPengingat(global.conn).catch(console.error)
      } catch (e) { console.error("[CRON] checkPengingat error:", e) }
    },
    { scheduled: true, timezone: cronTimezone },
  )
}

if (opts["server"]) await import("./server.js")

async function connectionUpdate(update) {
  const { receivedPendingNotifications, connection, lastDisconnect, isOnline, isNewLogin, qr } = update
  if (qr && !isPairing) {
    try {
      const qrTerminal = await qrcode.toString(qr, { type: "terminal", small: true })
      console.log(chalk.cyanBright("\nScan QR Code di bawah menggunakan WhatsApp Anda:\n"))
      console.log(qrTerminal)
    } catch (err) {
      console.error("Gagal menampilkan QR Code:", err)
    }
  }
  if (isNewLogin) conn.isInit = true
  if (connection == "connecting") console.log(chalk.redBright("Mengaktifkan Bot, Mohon tunggu sebentar..."))
  if (connection == "open") console.log(chalk.green("Tersambung"))
  if (isOnline == true) console.log(chalk.green("Status Aktif"))
  if (isOnline == false) console.log(chalk.red("Status Mati"))
  if (receivedPendingNotifications) console.log(chalk.yellow("Menunggu Pesan Baru"))
  if (connection == "close") {
    const statusCode = lastDisconnect?.error?.output?.statusCode
    console.log(chalk.red(`Koneksi terputus (code: ${statusCode || 'unknown'})`))
    if (statusCode === DisconnectReason.loggedOut) {
      console.log(chalk.red("Bot logged out! Silakan scan ulang QR atau gunakan kode pairing."))
    } else {
      console.log(chalk.yellow("Mencoba menyambung ulang..."))
      await global.reloadHandler(true)
    }
  }
  if (connection == "open") {
    if (global.db.data) {
      checkBackupSC(conn).catch(console.error)
      checkBackupDB(conn).catch(console.error)
    }
  }
  global.timestamp.connect = new Date()
  if (global.db.data == null) await global.loadDatabase()
}

process.on("uncaughtException", console.error)
process.on("unhandledRejection", console.error)

let isInit = true
let handler = await import("./handler.js")

global.reloadHandler = async function (restatConn) {
  try {
    const Handler = await import(`./handler.js?update=${Date.now()}`).catch(console.error)
    if (Object.keys(Handler || {}).length) handler = Handler
  } catch (e) {
    console.error(e)
  }
  if (restatConn) {
    const oldChats = conn.chats
    try {
      global.conn.ws.close()
    } catch {}
    conn.ev.removeAllListeners()
    global.conn = makeWASocket(connectionOptions, {
      chats: oldChats,
    })
    isInit = true
    if (isPairing && !global.conn.authState.creds.registered && pairingNumber) {
      setTimeout(async () => {
        await requestPairing(global.conn, pairingNumber)
      }, 3000)
    }
  }

  if (!isInit) {
    conn.ev.off("messages.upsert", conn.handler)
    conn.ev.off("group-participants.update", conn.participantsUpdate)
    conn.ev.off("message.delete", conn.onDelete)
    conn.ev.off("connection.update", conn.connectionUpdate)
    conn.ev.off("creds.update", conn.credsUpdate)
  }

  conn.spromote = "@user sekarang admin!"
  conn.sdemote = "@user sekarang bukan admin!"
  conn.welcome = "Hallo @user Selamat datang di @subject\n\n@desc"
  conn.bye = "Selamat tinggal @user"
  conn.sRevoke = "Link group telah diubah ke \n@revoke"

  conn.handler = handler.handler.bind(global.conn)
  conn.participantsUpdate = handler.participantsUpdate.bind(global.conn)
  conn.onDelete = handler.deleteUpdate.bind(global.conn)
  conn.connectionUpdate = connectionUpdate.bind(global.conn)
  conn.credsUpdate = saveCreds.bind(global.conn)

  conn.ev.on("messages.upsert", conn.handler)
  conn.ev.on("group-participants.update", conn.participantsUpdate)
  conn.ev.on("message.delete", conn.onDelete)
  conn.ev.on("connection.update", conn.connectionUpdate)
  conn.ev.on("creds.update", conn.credsUpdate)
  isInit = false
  return true
}

await global.reloadHandler()

async function _quickTest() {
  let test = await Promise.all(
    [spawn("ffmpeg"), spawn("ffprobe"), spawn("ffmpeg", ["-hide_banner", "-loglevel", "error", "-filter_complex", "color", "-frames:v", "1", "-f", "webp", "-"]), spawn("convert"), spawn("magick"), spawn("gm"), spawn("find", ["--version"])].map((p) => {
      return Promise.race([
        new Promise((resolve) => {
          p.on("close", (code) => {
            resolve(code !== 127)
          })
        }),
        new Promise((resolve) => {
          p.on("error", (_) => resolve(false))
        }),
      ])
    }),
  )
  let [ffmpeg, ffprobe, ffmpegWebp, convert, magick, gm, find] = test
  let s = (global.support = { ffmpeg, ffprobe, ffmpegWebp, convert, magick, gm, find })
  Object.freeze(global.support)

  if (!s.ffmpeg) conn.logger.warn("Please install ffmpeg for sending videos (pkg install ffmpeg)")
  if (s.ffmpeg && !s.ffmpegWebp) conn.logger.warn("Stickers may not animated without libwebp on ffmpeg (--enable-ibwebp while compiling ffmpeg)")
  if (!s.convert && !s.magick && !s.gm) conn.logger.warn("Stickers may not work without imagemagick if libwebp on ffmpeg doesnt isntalled (pkg install imagemagick)")
}

_quickTest()
  .then(() => console.success(chalk.greenBright(`\n  Semua resources siap dikerahkan!\n`)))
  .catch(console.error)
