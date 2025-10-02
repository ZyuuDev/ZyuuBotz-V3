// plugins/jadibot/jadibot.js
// .jadibot 628xxxx 1d|2d|3d|... → wajib make durasi
// Created By HaidarMahiru
process.env["NODE_TLS_REJECT_UNAUTHORIZED"] = "0"

import pino from "pino"
import fs from "fs"
import path from "path"
import os from "os"

// jangan diubah ubah!! kalo gamau error
import { makeWASocket } from "../../lib/simple.js"

import { useMultiFileAuthState, makeCacheableSignalKeyStore, fetchLatestBaileysVersion, DisconnectReason, Browsers } from "@whiskeysockets/baileys"

if (!global.conns) global.conns = []
if (!global.jadibotMap) global.jadibotMap = new Map()
if (!global.__jadibotExpiryLoaded) global.__jadibotExpiryLoaded = false
if (!global.__jadibotScheduler) global.__jadibotScheduler = null

const log = pino({ level: "info" })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

const digit = (s = "") => String(s).replace(/[^0-9]/g, "")
function canon(raw) {
  let n = digit(raw || "")
  if (!n) return ""
  if (n.startsWith("00")) n = n.replace(/^00+/, "")
  if (n.startsWith("0")) n = "62" + n.slice(1) // bias ID
  return n
}
const normalizeMsisdn = (raw) => canon(raw)

// sessions nya
function pickWritableBase() {
  const cands = [process.env.JADIBOT_DIR && path.resolve(process.env.JADIBOT_DIR), path.join(process.cwd(), "sessions-jadibot"), path.join(process.cwd(), ".data", "sessions-jadibot"), path.join(os.tmpdir(), "elaina-jadibot")].filter(Boolean)
  for (const base of cands) {
    try {
      fs.mkdirSync(base, { recursive: true, mode: 0o755 })
      fs.accessSync(base, fs.constants.W_OK)
      return base
    } catch {}
  }
  throw new Error("Tidak ada folder writable. Set env JADIBOT_DIR atau pastikan ./sessions-jadibot writable.")
}
const BASE = pickWritableBase()
const authDirOf = (msisdn) => path.join(BASE, msisdn)
const EXP_PATH = path.join(BASE, "expiry.json")

// exp
function loadExpiry() {
  if (global.__jadibotExpiryLoaded) return
  try {
    const raw = fs.existsSync(EXP_PATH) ? fs.readFileSync(EXP_PATH, "utf-8") : "{}"
    const obj = JSON.parse(raw || "{}")
    global.jadibotExpiry = obj // { "62xxxx": expiresAtMs }
  } catch {
    global.jadibotExpiry = {}
  }
  global.__jadibotExpiryLoaded = true
}
function saveExpiry() {
  try {
    fs.writeFileSync(EXP_PATH, JSON.stringify(global.jadibotExpiry || {}, null, 2))
  } catch {}
}
function getExpiry(num) {
  loadExpiry()
  const n = canon(num)
  return Number((global.jadibotExpiry || {})[n] || 0)
}
function setExpiry(num, expiresAtMs) {
  loadExpiry()
  const n = canon(num)
  if (!global.jadibotExpiry) global.jadibotExpiry = {}
  if (expiresAtMs) global.jadibotExpiry[n] = Number(expiresAtMs)
  else delete global.jadibotExpiry[n]
  saveExpiry()
}

function parseDays(spec) {
  const m = String(spec || "")
    .trim()
    .match(/^(\d+)\s*d$/i)
  if (!m) return 0
  const days = Math.max(1, parseInt(m[1], 10))
  return Date.now() + days * 86400e3
}

function setMeta(msisdn, info) {
  const k = canon(msisdn)
  if (global.jadibotMap instanceof Map) global.jadibotMap.set(k, info)
  else global.jadibotMap[k] = info
}
function getMeta(msisdn) {
  const k = canon(msisdn)
  return global.jadibotMap instanceof Map ? global.jadibotMap.get(k) || {} : global.jadibotMap[k] || {}
}
function delMeta(msisdn) {
  const k = canon(msisdn)
  if (global.jadibotMap instanceof Map) global.jadibotMap.delete(k)
  else delete global.jadibotMap[k]
}
function getChildByNumber(n) {
  n = canon(n)
  return (global.conns || []).find((c) => canon(c.__number || "") === n)
}

async function bindHandlersToChild(child) {
  if (typeof global.bindHandlersTo === "function") {
    try {
      global.bindHandlersTo(child)
      return
    } catch {}
  }
  const here = path.dirname(new URL(import.meta.url).pathname)
  const candidates = ["../../handler/main.js", "../../handler/index.js", "../../handler.js", "../../main.js"]
  let mod = null
  for (const rel of candidates) {
    const abs = path.normalize(path.join(here, rel))
    try {
      mod = await import("file://" + abs)
      break
    } catch {}
  }
  const h = mod?.handler || mod?.default || {}
  const onMsg = (h.handler || h)?.bind?.(child) || (() => {})
  const onPart = (h.participantsUpdate || mod?.participantsUpdate || (() => {}))?.bind?.(child) || (() => {})
  const onDelete = (h.deleteUpdate || mod?.deleteUpdate || (() => {}))?.bind?.(child) || (() => {})
  child.ev.on("messages.upsert", onMsg)
  child.ev.on("group-participants.update", onPart)
  child.ev.on("message.delete", onDelete)
  child.__isSubBot = true
  child.isOwner = () => false
}

async function stopChild(num, reason = "stopped") {
  const msisdn = canon(num)
  const child = getChildByNumber(msisdn)
  if (child) {
    try {
      await child.ws.close()
    } catch {}
    const idx = global.conns.indexOf(child)
    if (idx >= 0) global.conns.splice(idx, 1)
  }
  try {
    const dir = authDirOf(msisdn)
    if (dir) fs.rmSync(dir, { recursive: true, force: true })
  } catch {}
  delMeta(msisdn)
  setExpiry(msisdn, 0)
  const txt = reason === "expired" ? `Masa aktif jadibot telah habis. jadibot ini telah dimatikan otomatis oleh sistem.\nTerimakasih sudah sewa jadibot _${global.config.watermark}_\nBot Telah dimatikan oleh owner, maku perpanjangan? Chat Owner Saja Atau bisa otomatis dengan cara\nKetik *.jadibot 628xxxx 1d` : `Bot Telah dimatikan oleh owner/sistem, maku perpanjangan? Chat Owner Saja Atau bisa otomatis dengan cara\nKetik *.jadibot 628xxx 1d`
  try {
    await (global.conn || global?.primaryConn || global?.mainConn)?.sendMessage(`${msisdn}@s.whatsapp.net`, { text: txt })
  } catch {}
  return true
}

async function makeChild(msisdn) {
  const dir = authDirOf(msisdn)
  fs.mkdirSync(dir, { recursive: true, mode: 0o755 })
  const { state, saveCreds } = await useMultiFileAuthState(dir)
  const { version } = await fetchLatestBaileysVersion()

  const sock = makeWASocket({
    version,
    printQRInTerminal: false,
    auth: {
      creds: state.creds,
      keys: makeCacheableSignalKeyStore(state.keys, pino().child({ level: "silent", stream: "store" })),
    },
    browser: Browsers.ubuntu("Chrome"),
    syncFullHistory: false,
    markOnlineOnConnect: false,
    connectTimeoutMs: 30_000,
    logger: log,
  })

  sock.__number = canon(msisdn)
  sock.__stateDir = dir
  sock.ev.on("creds.update", saveCreds)

  sock.ev.on("connection.update", async ({ connection, lastDisconnect }) => {
    const meta = getMeta(msisdn) || {}
    if (connection === "open") {
      if (!global.conns.includes(sock)) global.conns.push(sock)
      const info = {
        ...meta,
        jid: sock.user?.id,
        name: sock.user?.name || sock.user?.id,
        number: canon(msisdn),
        since: meta?.since || Date.now(),
        dir: sock.__stateDir,
        state: "open",
        expiresAt: getExpiry(msisdn) || meta.expiresAt,
      }
      setMeta(msisdn, info)

      await wait(450)
      try {
        await global.conn?.sendMessage(`${canon(msisdn)}@s.whatsapp.net`, { text: "Perangkat berhasil ditautkan. Bot siap digunakan sampai waktu sewa." })
      } catch {}
      try {
        const exp = info.expiresAt ? new Date(info.expiresAt).toLocaleString("id-ID") : "∞"
        await global.conn?.reply(global.lastJadiBotChat || "", `Sukses jadibot untuk nomor ini ${canon(msisdn)} tersambung sebagai ${sock.user?.id}.\n*Masa aktif hingga*: ${exp}`, null)
      } catch {}
    }
    if (connection === "close") {
      const code = lastDisconnect?.error?.output?.statusCode || lastDisconnect?.error?.statusCode
      const isLoggedOut = code === DisconnectReason.loggedOut
      if (isLoggedOut) {
        delMeta(msisdn)
        setExpiry(msisdn, 0)
      }
    }
  })

  await bindHandlersToChild(sock)
  sock.__already = !!state?.creds?.registered
  return sock
}

async function requestCodeWithRetry(sock, msisdn, attempts = 5) {
  let last
  for (let i = 0; i < attempts; i++) {
    try {
      await wait(1000 + i * 700)
      const code = await sock.requestPairingCode(canon(msisdn))
      if (!code) throw new Error("pairing code kosong")
      return String(code)
    } catch (e) {
      last = e
      const sc = e?.output?.statusCode || e?.data?.statusCode
      const msg = String(e?.message || "")
      const transient = sc === 428 || /Connection Closed|WebSocket/i.test(msg)
      if (transient && i < attempts - 1) continue
      throw e
    }
  }
  throw last
}

async function restartAfterPair({ msisdn, m, conn, why = "" }) {
  try {
    await conn.reply(m.chat, `Pairing diterima (${why}). Menyambungkan ulang…`, m)
  } catch {}
  const ex = getChildByNumber(msisdn)
  if (ex) {
    try {
      await ex.ws.close()
    } catch {}
    const i = global.conns.indexOf(ex)
    if (i >= 0) global.conns.splice(i, 1)
  }
  const child2 = await makeChild(msisdn)
  child2.ev.on("connection.update", async ({ connection }) => {
    if (connection === "open") {
      await wait(500)
      try {
        await conn.sendMessage(`${canon(msisdn)}@s.whatsapp.net`, { text: "Perangkat berhasil ditautkan. Bot siap digunakan sampai waktu sewa." })
      } catch {}
      try {
        await conn.reply(m.chat, `Berhasil sewa Jadibot untuk nomor ${canon(msisdn)} tersambung sebagai ${child2.user?.id}`, m)
      } catch {}
    }
  })
  return child2
}

async function ensureScheduler() {
  loadExpiry()

  try {
    const now = Date.now()
    const entries = global.jadibotExpiry || {}
    for (const k of Object.keys(entries)) {
      const exp = Number(entries[k] || 0)
      if (exp && now >= exp) {
        await stopChild(k, "expired")
        Object.values(global.db.data.users).map((u) => {
          if (u.jadibotList && u.jadibotList.find((v) => v.nomor === k)) {
            u.jadibotList = u.jadibotList.filter((v) => v.nomor !== k)
          }
        })
      }
    }
  } catch {}
}

let handler = async (m, { conn, text, usedPrefix, user }) => {
  if (conn.user?.jid && global.conn?.user?.jid && conn.user.jid !== global.conn.user.jid) {
    return conn.reply(m.chat, "Perintah ini hanya di bot utama.", m)
  }

  const parts = String(text || "")
    .trim()
    .split(/\s+/)
  const msisdn = normalizeMsisdn(parts[0] || "")
  let spec = parts[1] || "1d"

  if (!msisdn) {
    return conn.reply(m.chat, `Masukan format yang benar!\n\nContoh:\n${usedPrefix}jadibot 62xxxxxxxxxx 1`, m)
  }

  let until = parseDays(spec)
  let day = parseInt(spec)
  if (!until) {
    return conn.reply(m.chat, "Durasi tidak valid. Gunakan format hari: 1d / 2d / 3d / ...", m)
  }

  if (user.limitjb < day) {
    return conn.reply(m.chat, `Limit jadibot kamu tidak cukup untuk durasi tersebut. Silahkan membeli limit terlebih dahulu menggunakan command *${usedPrefix}buylimitjb <jumlah>*`, m)
  }

  if (user.jadibotList && user.jadibotList.find((v) => v.nomor !== canon(msisdn))) {
    user.limitjb -= day
    conn.reply(m.chat, `Limit jadibot kamu tersisa ${user.limitjb}`, m)
  }

  global.lastJadiBotChat = m.chat

  await conn.reply(m.chat, `Menyiapkan sesi di: ${authDirOf(msisdn)}\nMasa aktif: hingga ${new Date(until).toLocaleString("id-ID")}\nMohon tunggu…`, m)

  const existed = getChildByNumber(msisdn)
  const child = existed || (await makeChild(msisdn))

  let waitingPairAck = false
  child.ev.on("connection.update", async ({ connection, lastDisconnect }) => {
    if (connection === "close") {
      const code = lastDisconnect?.error?.output?.statusCode || lastDisconnect?.error?.statusCode
      const isLoggedOut = code === DisconnectReason.loggedOut
      if (!isLoggedOut && (code === 515 || code === 410 || waitingPairAck)) {
        waitingPairAck = false
        await restartAfterPair({ msisdn, m, conn, why: `code ${code || "stream closed"}` })
      }
    }
  })

  if (child?.__already || child?.user?.id) {
    return conn.reply(m.chat, `Sesi ${canon(msisdn)} sudah terdaftar. Mencoba tersambung tanpa pairing…`, m)
  }

  setExpiry(msisdn, until)

  try {
    const code = await requestCodeWithRetry(child, msisdn, 5)
    waitingPairAck = true
    const RAW = code.replace(/[^A-Za-z0-9]/g, "")
    const msg = `Pairing Code untuk ${canon(msisdn)}
Masukkan Pairing ini di Wa Bot Yang Mau Disewa:

• KODE: ${code}

WA → Perangkat Tertaut → *Tautkan dengan nomor telepon*.
Setelah benar, koneksi akan restart otomatis lalu bot kirim *SUKSES*.
Masa aktif hingga: ${new Date(until).toLocaleString("id-ID")}`
    await conn.reply(m.chat, msg, m)
    try {
      await conn.sendMessage(`${canon(msisdn)}@s.whatsapp.net`, { text: msg })
    } catch {}
    user.jadibotList.append({ nomor: canon(msisdn), expired: until })
  } catch (e) {
    const sc = e?.output?.statusCode || e?.data?.statusCode
    await conn.reply(m.chat, `Gagal ambil pairing code${sc ? ` (HTTP ${sc})` : ""}:\n${e?.message || e}`, m)
  }
}

handler.help = ["jadibot"]
handler.tags = ["jadibot"]
handler.command = /^jadibot$/i
export default handler
export { getExpiry, setExpiry, ensureScheduler, stopChild, makeChild, getChildByNumber }
