import pino from "pino"
import fs from "fs"
import path from "path"
import os from "os"

import { makeWASocket } from "../../lib/simple.js"

import { useMultiFileAuthState, makeCacheableSignalKeyStore, fetchLatestBaileysVersion, DisconnectReason, Browsers } from "@whiskeysockets/baileys"

if (!global.conns) global.conns = []
if (!global.jadibotMap) global.jadibotMap = new Map()

let handler = async (m, { conn, text, usedPrefix, user, senderKey, command }) => {
  if (conn.user?.jid && global.conn?.user?.jid && conn.user.jid !== global.conn.user.jid) {
    return conn.reply(m.chat, "Perintah ini hanya di bot utama.", m)
  }

  if (/help/i.test(text)) {
    const caption = `
Cara Penggunaan - JadiBot

- Untuk menyambungkan nomor kamu ke bot ini, ketik:
> ${usedPrefix}jadibot 62xxxxxxxxxx
> Contoh: ${usedPrefix}jadibot 6281234567890

- Untuk menyambungkan ulang nomor yang sudah terdaftar, ketik:
> ${usedPrefix}reconnect 62xxxxxxxxxx
> Contoh: ${usedPrefix}reconnect 6281234567890

- Untuk memperpanjang masa aktif bot, ketik:
> ${usedPrefix}perpanjangbot 10d
> Keterangan: 10d = 10 hari, 30d = 30 hari, dst.

- Untuk menghapus sesi bot, ketik:
> ${usedPrefix}stopjadibot 62xxxxxxxxxx
> Contoh: ${usedPrefix}stopjadibot 6281234567890

- Untuk melihat daftar nomor yang tersambung, ketik:
> ${usedPrefix}listjadibot
`
    return conn.reply(m.chat, caption.trim(), m)
  }

  const parts = String(text || "")
    .trim()
    .split(/\s+/)
  const msisdn = normalizeMsisdn(parts[0] || "")

  const bot = global.db.data.bots || {}

  if (!msisdn) {
    return conn.reply(m.chat, `Masukan format yang benar!\n\nContoh:\n${usedPrefix}jadibot 62xxxxxxxxxx \n\nAtau\n${usedPrefix + command} help`, m)
  }

  if (user.limitjb < 1) {
    return conn.reply(m.chat, `Limit jadibot kamu habis. silahkan beli terlebih dahulu, dengan command\n*${usedPrefix}buylimitjb 10d*`, m)
  } else {
    user.limitjb -= 1
    await conn.reply(m.chat, `Berhasil menggunakan 1 limit jadibot, Sisa limit jadibot kamu ${user.limitjb}JB`, m)
  }

  global.lastJadiBotChat = m.chat

  await conn.reply(m.chat, `Menyiapkan sesi di: ${authDirOf(msisdn)}\nMohon tunggu…`, m)

  const child = await makeChild(msisdn)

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

  try {
    const code = await requestCodeWithRetry(child, msisdn, 5)
    const expired = Date.now() + 86400000
    waitingPairAck = true
    const msg = `Pairing Code untuk ${canon(msisdn)}
Masukkan Pairing ini di Wa Bot Yang Mau Disewa:

• KODE: ${code}

WA → Perangkat Tertaut → *Tautkan dengan nomor telepon*.
Setelah benar, koneksi akan restart otomatis lalu bot kirim *SUKSES*.
Masa aktif hingga: ${new Date(expired).toLocaleString("id-ID")}`
    await conn.reply(m.chat, msg, m)
    user.jadibotList.push({ nomor: canon(msisdn), expired: expired })
    bot.jadibot[msisdn] = { expiredAt: expired, owner: senderKey, aktif: true }
  } catch (e) {
    const sc = e?.output?.statusCode || e?.data?.statusCode
    await conn.reply(m.chat, `Gagal ambil pairing code${sc ? ` (HTTP ${sc})` : ""}:\n${e?.message || e}`, m)
  }
}

handler.help = ["jadibot"]
handler.tags = ["jadibot"]
handler.command = /^jadibot$/i
export default handler

export { ensureScheduler, stopChild, makeChild, getChildByNumber, restartAfterPair, normalizeMsisdn, canon, digit }

const log = pino({ level: "info" })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

const digit = (s = "") => String(s).replace(/[^0-9]/g, "")
function canon(raw) {
  let n = digit(raw || "")
  if (!n) return ""
  if (n.startsWith("00")) n = n.replace(/^00+/, "")
  if (n.startsWith("0")) n = "62" + n.slice(1)
  return n
}
const normalizeMsisdn = (raw) => canon(raw)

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
  const bot = global.db.data.bots || {}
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
  bot.jadibot[msisdn].aktif = false
  bot.jadibot[msisdn].lastAktif = Date.now()

  if (reason === "expired") {
    delete bot.jadibot[msisdn]
    Object.values(global.db.data.users).map((u) => {
      if (u.jadibotList && u.jadibotList.find((v) => v.nomor === msisdn)) {
        u.jadibotList = u.jadibotList.filter((v) => v.nomor !== msisdn)
      }
    })
  }
  const txt = reason === "expired" ? `Masa aktif jadibot telah habis. jadibot ini telah dimatikan otomatis oleh sistem.\n_Terimakasih sudah sewa jadibot_` : `Bot Telah dimatikan oleh owner/sistem, mau jadibot lagi? Chat Owner Saja Atau bisa otomatis dengan cara Ketik \n*.jadibot 628xxxxxxx*\n\n_Terimakasih sudah sewa jadibot_`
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
  const bot = global.db.data.bots || {}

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
        expiresAt: bot.jadibot[msisdn].expiredAt || meta.expiresAt,
      }
      setMeta(msisdn, info)

      await wait(450)

      try {
        const exp = info.expiresAt ? new Date(info.expiresAt).toLocaleString("id-ID") : "∞"
        await global.conn?.reply(global.lastJadiBotChat || "", `Sukses jadibot untuk nomor ini ${canon(msisdn)} tersambung sebagai ${sock.user?.id}.\n*Masa aktif hingga*: ${exp}\n\n_Untuk memperpanjang masa aktif bot, gunakan command_\n_*#perpanjangbot 10d*_`, null)
      } catch {}
    }
    if (connection === "close") {
      const code = lastDisconnect?.error?.output?.statusCode || lastDisconnect?.error?.statusCode
      const isLoggedOut = code === DisconnectReason.loggedOut
      if (isLoggedOut) {
        await stopChild(msisdn, "logged out")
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
  return child2
}

async function ensureScheduler() {
  try {
    const bot = global.db.data.bots || {}
    if (bot.jadibot) {
      for (const k of Object.keys(bot.jadibot)) {
        const exp = Number(bot.jadibot[k].expiredAt || 0)
        if (exp && now >= exp) {
          await stopChild(k, "expired")
        }
      }
    }
  } catch {}
}
