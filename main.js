import { setupCustomLogger } from "./lib/customLogger.js"
setupCustomLogger()

import fs from "fs"
import path from "path"
import { validateTenantId } from "./lib/security.js"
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
const { useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion, makeCacheableSignalKeyStore, Browsers } = await import("@whiskeysockets/baileys")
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

// Multi-tenant isolation support
let tenantId = opts["tenant"] || process.env.TENANT_ID || null
if (tenantId) {
  try {
    tenantId = validateTenantId(tenantId)
    console.info(`[Tenant] Running isolated worker for tenant: ${tenantId}`)
  } catch (err) {
    console.error(`[Tenant] Fatal error validating tenant ID: ${err.message}`)
    process.exit(1)
  }
}
global.tenantId = tenantId

let adapter
const dbUri = global.config?.database ?? ""
const dbName = global.config?.nameDB ?? ""

// Resolve database file path
let customDbPath = opts["db-path"] || opts["dbPath"] || process.env.DB_PATH || null
if (!customDbPath && tenantId) {
  const tenantDir = path.join("data", "tenants", tenantId)
  if (!fs.existsSync(tenantDir)) {
    fs.mkdirSync(tenantDir, { recursive: true })
  }
  customDbPath = path.join(tenantDir, "database.json")
}

try {
  if (/^https?:\/\//i.test(dbUri)) {
    console.log("Menggunakan cloudDBAdapter")
    global.dbPath = null
    adapter = new cloudDBAdapter(dbUri)
  } else if (/^mongodb(\+srv)?:\/\//i.test(dbUri)) {
    console.log(`Menggunakan ${global.config.mongoDBV2 ? "mongoDBV2" : "mongoDB"}`)
    global.dbPath = null
    adapter = global.config.mongoDBV2 ? new mongoDBV2(dbUri) : new mongoDB(dbUri)
  } else {
    const filePath = customDbPath || `${dbName ? dbName + "_" : ""}database.json`
    const dbDir = path.dirname(filePath)
    if (dbDir && !fs.existsSync(dbDir)) {
      fs.mkdirSync(dbDir, { recursive: true })
    }
    console.log(`Menggunakan file lokal: ${filePath}`)
    global.dbPath = filePath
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

// Resolve session auth directory
let customSessionDir = opts["session-dir"] || opts["sessionDir"] || process.env.SESSION_DIR || null
if (!customSessionDir && tenantId) {
  customSessionDir = path.join("data", "tenants", tenantId, "sessions")
}
const authFile = customSessionDir || `${opts._[0] || "sessions"}`
if (!fs.existsSync(authFile)) {
  fs.mkdirSync(authFile, { recursive: true })
}
global.authFile = authFile
console.info(`Load AuthFile dari ${authFile}\n`)
const { state, saveCreds } = await useMultiFileAuthState(authFile)

// If local session credentials indicate uncompleted / unregistered pairing (creds.me exists but not registered),
// clean up the orphaned companion state so Baileys can register cleanly instead of attempting invalid login
if (state.creds && !state.creds.registered && state.creds.me) {
  console.log(chalk.yellow("[Auth] Membersihkan kredensial sesi yang belum terdaftar (unregistered companion)..."))
  delete state.creds.me
  delete state.creds.pairingCode
  await saveCreds()
}

const { version, isLatest } = await fetchLatestBaileysVersion()

const connectionOptions = {
  version,
  syncFullHistory: false,
  browser: Browsers.ubuntu("Chrome"),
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
global.conn.isInit = false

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

// Mutex guard against concurrent pairing code requests
let isPairingInProgress = false

async function waitForSocketReady(targetConn, timeoutMs = 15000) {
  if (!targetConn) throw new Error("Socket WhatsApp belum diinisialisasi.")
  if (targetConn.authState?.creds?.registered) return true

  // If WebSocket is already open
  if (targetConn.ws?.isOpen) {
    await new Promise((r) => setTimeout(r, 600))
    return true
  }

  // If socket is permanently closed
  if (targetConn.ws?.isClosed) {
    throw new Error("Koneksi socket WhatsApp tertutup. Silakan tunggu bot selesai menghubungkan.")
  }

  // Use Baileys built-in waitForSocketOpen if available
  if (typeof targetConn.waitForSocketOpen === "function") {
    try {
      const waitPromise = targetConn.waitForSocketOpen()
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error("Batas waktu menunggu koneksi WhatsApp siap (timeout).")), timeoutMs)
      )
      await Promise.race([waitPromise, timeoutPromise])
      // Stabilization window for Noise protocol handshake
      await new Promise((r) => setTimeout(r, 600))
      return true
    } catch (err) {
      throw new Error(`Koneksi WhatsApp belum siap: ${err.message}`)
    }
  }

  // Fallback: poll ws.isOpen
  const startTime = Date.now()
  while (Date.now() - startTime < timeoutMs) {
    if (targetConn.ws?.isOpen) {
      await new Promise((r) => setTimeout(r, 600))
      return true
    }
    if (targetConn.ws?.isClosed) {
      throw new Error("Koneksi socket WhatsApp terputus sebelum siap.")
    }
    await new Promise((r) => setTimeout(r, 200))
  }

  throw new Error("Batas waktu terlampaui saat menunggu koneksi WhatsApp siap.")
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

async function requestPairing(targetConn, rawNumber) {
  if (!rawNumber) return

  let number = String(rawNumber).replace(/\D/g, "")
  if (number.startsWith("0")) {
    number = "62" + number.slice(1)
  }

  if (number.length < 7 || number.length > 16) {
    const errorMsg = "Format nomor WhatsApp tidak valid. Masukkan 7 hingga 16 digit angka (contoh: 628123456789)."
    console.error(chalk.red(`[Pairing] ${errorMsg}`))
    if (process.send && global.tenantId) {
      process.send({
        version: "1.0",
        tenantId: global.tenantId,
        type: "error",
        payload: { code: "INVALID_PHONE_NUMBER", message: errorMsg },
        timestamp: Date.now(),
      })
    }
    return
  }

  // If already registered/authenticated, no pairing code is needed
  if (targetConn?.authState?.creds?.registered) {
    const msg = "WhatsApp pada sesi ini sudah terhubung dan terdaftar. Tidak perlu meminta kode pairing lagi."
    console.log(chalk.green(`[Pairing] ${msg}`))
    if (process.send && global.tenantId) {
      process.send({
        version: "1.0",
        tenantId: global.tenantId,
        type: "status",
        payload: { connection: "open", isOnline: true, message: msg },
        timestamp: Date.now(),
      })
    }
    return
  }

  // Guard against concurrent pairing requests on the same socket
  if (isPairingInProgress) {
    console.log(chalk.yellow("[Pairing] Permintaan kode pairing lain sedang berjalan. Mengabaikan panggilan duplikat."))
    return
  }

  isPairingInProgress = true

  try {
    console.log(chalk.cyan(`[Pairing] Memverifikasi kesiapan koneksi WhatsApp untuk nomor +${number}...`))
    await waitForSocketReady(targetConn, 15000)

    if (targetConn.authState?.creds?.registered) {
      console.log(chalk.green("[Pairing] Perangkat sudah terhubung."))
      return
    }

    console.log(chalk.cyan(`[Pairing] Mengirim permintaan kode pairing ke WhatsApp server...`))
    let code = await targetConn.requestPairingCode(number)
    code = code?.match(/.{1,4}/g)?.join("-") || code

    console.log(chalk.black(chalk.bgGreen(" KODE PAIRING ")), chalk.bold.greenBright(code))
    console.log(chalk.gray("Buka WhatsApp > Perangkat Tertaut > Tautkan dengan nomor telepon, lalu masukkan kode di atas."))

    if (process.send && global.tenantId) {
      process.send({
        version: "1.0",
        tenantId: global.tenantId,
        type: "pairing_code",
        payload: { code, phoneNumber: number },
        timestamp: Date.now(),
      })
    }
  } catch (err) {
    const isConnClosed = err?.message?.includes("Connection Closed") || err?.output?.statusCode === 428
    let friendlyMessage = `Gagal meminta kode pairing: ${err.message}`
    if (isConnClosed) {
      friendlyMessage = "Koneksi WhatsApp terputus sebelum kode pairing berhasil dibuat. Pastikan bot aktif dan coba lagi."
    }

    console.error(chalk.red(`[Pairing] ${friendlyMessage}`))

    // Rollback unlinked partial creds if Baileys mutated creds.me before failure
    // This prevents subsequent reconnection from crashing with 401 logged_out / Connection Failure
    if (targetConn?.authState?.creds && !targetConn.authState.creds.registered) {
      if (targetConn.authState.creds.me || targetConn.authState.creds.pairingCode) {
        delete targetConn.authState.creds.me
        delete targetConn.authState.creds.pairingCode
        try {
          targetConn.ev?.emit("creds.update", targetConn.authState.creds)
        } catch {}
      }
    }

    if (process.send && global.tenantId) {
      process.send({
        version: "1.0",
        tenantId: global.tenantId,
        type: "error",
        payload: {
          code: isConnClosed ? "CONNECTION_CLOSED" : "PAIRING_FAILED",
          message: friendlyMessage,
          rawError: err.message,
        },
        timestamp: Date.now(),
      })
    }
  } finally {
    isPairingInProgress = false
  }
}

let pairingTimer = null
// In multi-tenant worker mode (under Control Plane), do NOT default to the hardcoded config.pairingNumber.
// Pairing requests are triggered on-demand via IPC or via explicit CLI --pairing-number.
let pairingNumber = (opts["pairing-number"] || opts["pairingNumber"] || (!process.send && !global.tenantId ? global.config.pairingNumber : "") || "").toString().replace(/\D/g, "")
if (isPairing && !global.conn?.authState?.creds?.registered && !process.send && !global.tenantId) {
  if (!pairingNumber) {
    pairingNumber = await getValidatedPairingNumber()
  }
  if (pairingNumber) {
    pairingTimer = setTimeout(async () => {
      pairingTimer = null
      if (global.conn && !global.conn.authState?.creds?.registered) {
        await requestPairing(global.conn, pairingNumber)
      }
    }, 2000)
  }
}

// IPC listener for on-demand pairing code requests from Control Plane
if (process.send) {
  process.on("message", async (msg) => {
    if (!msg || typeof msg !== "object") return
    if (msg.tenantId && msg.tenantId !== global.tenantId) return

    if (msg.type === "request_pairing_code" && msg.phoneNumber) {
      if (global.conn) {
        await requestPairing(global.conn, msg.phoneNumber)
      } else {
        process.send({
          version: "1.0",
          tenantId: global.tenantId,
          type: "error",
          payload: { code: "NO_ACTIVE_SOCKET", message: "Socket WhatsApp belum aktif." },
          timestamp: Date.now(),
        })
      }
    }
  })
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

// Reconnection & lifecycle state coordinator
let isReconnecting = false
let reconnectAttempts = 0
let reconnectTimer = null
const RECONNECT_BASE_DELAY_MS = 3000
const RECONNECT_MAX_DELAY_MS = 30000

function cancelReconnect() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer)
    reconnectTimer = null
  }
  isReconnecting = false
}

function calculateReconnectDelay(attempts) {
  const exponent = Math.max(0, attempts - 1)
  const rawDelay = Math.min(RECONNECT_BASE_DELAY_MS * Math.pow(1.5, exponent), RECONNECT_MAX_DELAY_MS)
  const jitter = Math.floor(Math.random() * 500)
  return Math.round(rawDelay + jitter)
}

function scheduleReconnect(statusCode, errorMessage, isRestartRequired = false) {
  if (isReconnecting || reconnectTimer) {
    console.log(chalk.gray(`[WhatsApp] Rekoneksi sudah dijadwalkan atau sedang berlangsung. Mengabaikan panggilan duplikat.`))
    return
  }

  isReconnecting = true
  reconnectAttempts++

  // For DisconnectReason.restartRequired (515), Baileys recommends a fast restart (1-2s)
  // For other disconnects (408, 428, network drop, etc.), use exponential backoff
  const delayMs = isRestartRequired ? 1500 : calculateReconnectDelay(reconnectAttempts)

  console.log(chalk.yellow(`[WhatsApp] Menjadwalkan rekoneksi #${reconnectAttempts} dalam ${delayMs}ms (code: ${statusCode ?? 'null'}, reason: ${errorMessage})...`))

  reconnectTimer = setTimeout(async () => {
    reconnectTimer = null
    try {
      console.log(chalk.cyanBright(`[WhatsApp] Memulai rekoneksi #${reconnectAttempts}...`))
      await global.reloadHandler(true)
    } catch (err) {
      console.error(chalk.red(`[WhatsApp] Error saat rekoneksi #${reconnectAttempts}:`), err?.message || err)
    } finally {
      isReconnecting = false
    }
  }, delayMs)
}

async function connectionUpdate(update) {
  const { receivedPendingNotifications, connection, lastDisconnect, isOnline, isNewLogin, qr } = update
  if (qr) {
    if (process.send && global.tenantId) {
      process.send({
        version: "1.0",
        tenantId: global.tenantId,
        type: "qr",
        payload: { qr },
        timestamp: Date.now(),
      })
    }

    if (!process.send) {
      if (!isPairing) {
        try {
          const qrTerminal = await qrcode.toString(qr, { type: "terminal", small: true })
          console.log(chalk.cyanBright("\nScan QR Code di bawah menggunakan WhatsApp Anda:\n"))
          console.log(qrTerminal)
        } catch (err) {
          console.error("Gagal menampilkan QR Code:", err)
        }
      }
    } else {
      console.log(chalk.cyanBright("[Tenant] QR Code generated and transmitted via secure IPC."))
    }
  }
  if (isNewLogin && global.conn) global.conn.isInit = true
  if (connection == "connecting") {
    console.log(chalk.redBright("Mengaktifkan Bot, Mohon tunggu sebentar..."))
    if (process.send && global.tenantId) {
      process.send({
        version: "1.0",
        tenantId: global.tenantId,
        type: "status",
        payload: { connection: "connecting", isOnline: false },
        timestamp: Date.now(),
      })
    }
  }
  if (connection == "open") {
    reconnectAttempts = 0
    cancelReconnect()
    console.log(chalk.green("Tersambung ke WhatsApp"))
    if (process.send && global.tenantId) {
      process.send({
        version: "1.0",
        tenantId: global.tenantId,
        type: "status",
        payload: { connection: "open", isOnline: true },
        timestamp: Date.now(),
      })
    }
  }
  if (isOnline == true) console.log(chalk.green("Status Aktif"))
  if (isOnline == false) console.log(chalk.red("Status Mati"))
  if (receivedPendingNotifications) console.log(chalk.yellow("Menunggu Pesan Baru"))
  if (connection == "close") {
    const error = lastDisconnect?.error
    const statusCode = error?.output?.statusCode || error?.status || null
    const errorMessage = error?.message || error?.output?.payload?.message || "Unknown disconnect error"
    const isQrTimeout = errorMessage.includes("QR refs attempts ended") || /qr.*timeout/i.test(errorMessage)
    const isLoggedOut = statusCode === DisconnectReason.loggedOut
    const isRestartRequired = statusCode === DisconnectReason.restartRequired

    let disconnectReason = "connection_closed"
    if (isLoggedOut) disconnectReason = "logged_out"
    else if (isQrTimeout) disconnectReason = "qr_timeout"
    else if (statusCode === DisconnectReason.timedOut || statusCode === DisconnectReason.connectionLost) disconnectReason = "timed_out"
    else if (isRestartRequired) disconnectReason = "restart_required"

    console.log(chalk.red(`[WhatsApp] Koneksi terputus: code=${statusCode ?? 'unknown'}, reason=${disconnectReason}, message=${errorMessage}`))

    if (process.send && global.tenantId) {
      process.send({
        version: "1.0",
        tenantId: global.tenantId,
        type: "status",
        payload: {
          connection: "close",
          isOnline: false,
          statusCode: statusCode || null,
          reason: disconnectReason,
          message: errorMessage,
        },
        timestamp: Date.now(),
      })
    }

    if (isLoggedOut) {
      console.log(chalk.red("[WhatsApp] Sesi telah keluar (logged out / unlinked). Reconnect otomatis dihentikan. Silakan login ulang via QR atau pairing code."))
      cancelReconnect()
      return
    }

    scheduleReconnect(statusCode, errorMessage, isRestartRequired)
  }
  if (connection == "open") {
    if (global.db.data && global.conn) {
      checkBackupSC(global.conn).catch(console.error)
      checkBackupDB(global.conn).catch(console.error)
    }
  }
  global.timestamp.connect = new Date()
  if (global.db.data == null) await global.loadDatabase()
}

process.on("uncaughtException", console.error)
process.on("unhandledRejection", console.error)

function cleanupAndExit() {
  cancelReconnect()
  if (pairingTimer) {
    clearTimeout(pairingTimer)
    pairingTimer = null
  }
  if (global.conn) {
    try {
      global.conn.ev?.removeAllListeners()
      if (typeof global.conn.end === "function") {
        global.conn.end(new Error("Worker process shutting down"))
      } else if (global.conn.ws?.close) {
        global.conn.ws.close()
      }
    } catch {}
  }
}

process.once("SIGTERM", () => {
  cleanupAndExit()
  process.exit(0)
})

process.once("SIGINT", () => {
  cleanupAndExit()
  process.exit(0)
})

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
    const oldChats = global.conn?.chats || {}

    // Clean up existing socket cleanly before creating a new one
    if (global.conn) {
      try {
        global.conn.ev?.removeAllListeners()
      } catch {}
      try {
        if (typeof global.conn.end === "function") {
          global.conn.end(new Error("Reconnecting Baileys socket"))
        } else if (global.conn.ws?.close) {
          global.conn.ws.close()
        }
      } catch {}
    }

    if (pairingTimer) {
      clearTimeout(pairingTimer)
      pairingTimer = null
    }

    global.conn = makeWASocket(connectionOptions, {
      chats: oldChats,
    })
    isInit = true
    if (isPairing && !global.conn.authState.creds.registered && pairingNumber && !process.send && !global.tenantId) {
      pairingTimer = setTimeout(async () => {
        pairingTimer = null
        if (global.conn && !global.conn.authState.creds.registered) {
          await requestPairing(global.conn, pairingNumber)
        }
      }, 3000)
    }
  }

  if (!isInit && global.conn?.ev) {
    global.conn.ev.off("messages.upsert", global.conn.handler)
    global.conn.ev.off("group-participants.update", global.conn.participantsUpdate)
    global.conn.ev.off("message.delete", global.conn.onDelete)
    global.conn.ev.off("connection.update", global.conn.connectionUpdate)
    global.conn.ev.off("creds.update", global.conn.credsUpdate)
  }

  global.conn.spromote = "@user sekarang admin!"
  global.conn.sdemote = "@user sekarang bukan admin!"
  global.conn.welcome = "Hallo @user Selamat datang di @subject\n\n@desc"
  global.conn.bye = "Selamat tinggal @user"
  global.conn.sRevoke = "Link group telah diubah ke \n@revoke"

  global.conn.handler = handler.handler.bind(global.conn)
  global.conn.participantsUpdate = handler.participantsUpdate.bind(global.conn)
  global.conn.onDelete = handler.deleteUpdate.bind(global.conn)
  global.conn.connectionUpdate = connectionUpdate.bind(global.conn)
  global.conn.credsUpdate = saveCreds.bind(global.conn)

  global.conn.ev.on("messages.upsert", global.conn.handler)
  global.conn.ev.on("group-participants.update", global.conn.participantsUpdate)
  global.conn.ev.on("message.delete", global.conn.onDelete)
  global.conn.ev.on("connection.update", global.conn.connectionUpdate)
  global.conn.ev.on("creds.update", global.conn.credsUpdate)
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
