import { canon } from "./jadibot-main.js"

let handler = async (m, { conn }) => {
  if (!global.conns) global.conns = []
  if (!global.jadibotMap) global.jadibotMap = new Map()
  const bot = global.db.data?.bots || {}

  const rows = []
  const pushRow = (meta, key) => {
    const num = canon(conn.decodeJid(meta?.jid) || key || "")
    const name = meta?.name || conn.decodeJid(meta?.jid) || key || num
    const up = meta?.since ? fmtUptime(Date.now() - meta.since) : "-"
    const expMsStore = Number(bot.jadibot?.[key]?.expiredAt || 0)
    const expMsMeta = Number(meta?.expiresAt || 0)
    const expMs = expMsStore || expMsMeta || 0
    const left = expMs ? humanLeft(expMs) : "∞"
    const until = expMs ? fmtDate(expMs) : "∞"
    const aktif = bot.jadibot?.[key]?.aktif
    rows.push({ name, num, up, left, until, aktif })
  }

  if (global.jadibotMap instanceof Map) {
    for (const [key, meta] of global.jadibotMap.entries()) pushRow(meta, key)
  } else {
    for (const key of Object.keys(global.jadibotMap)) pushRow(global.jadibotMap[key], key)
  }

  if (!rows.length) {
    const alive = global.conns.filter((c) => c?.user)
    for (const c of alive) {
      const num = canon(conn.decodeJid(c.user?.id) || "")
      const name = c.user?.name || conn.decodeJid(c.user?.id) || num
      rows.push({ name, num, up: "-", left: "?", until: "?" })
    }
  }

  if (!rows.length) return conn.reply(m.chat, "Tidak ada sub-bot aktif.", m)

  const msg = ["*Daftar JadiBot Aktif:*", ...rows.map((r, i) => [`${i + 1}. ${r.name}`, `   wa.me/${r.num}`, `• Up: ${r.up}`, `• Sisa: ${r.left}`, `• Aktif: ${r.aktif ? "✅" : "❌"}`, `• Expired: ${r.until}`].join("\n"))].join("\n")

  await conn.reply(m.chat, msg, m)
}

handler.help = ["listjadibot"]
handler.tags = ["jadibot"]
handler.command = /^(listjadibot|listbot|listjadibotaktif|listbotaktif)$/i
export default handler

function pad2(x) {
  return String(x).padStart(2, "0")
}
function fmtUptime(ms) {
  const s = Math.max(1, (ms / 1000) | 0)
  const h = (s / 3600) | 0,
    m = ((s % 3600) / 60) | 0,
    sc = s % 60
  return `${h}h ${m}m ${sc}s`
}
function humanLeft(ts) {
  const left = ts - Date.now()
  if (left <= 0) return "expired"
  const s = (left / 1000) | 0,
    h = (s / 3600) | 0,
    m = ((s % 3600) / 60) | 0,
    sc = s % 60
  return `${h}h ${m}m ${sc}s`
}
function fmtDate(ts) {
  const d = new Date(Number(ts))
  if (isNaN(d)) return String(ts)
  const DD = pad2(d.getDate())
  const MM = pad2(d.getMonth() + 1)
  const YYYY = d.getFullYear()
  const HH = pad2(d.getHours())
  const mm = pad2(d.getMinutes())
  const ss = pad2(d.getSeconds())
  return `${DD}/${MM}/${YYYY} ${HH}.${mm}.${ss}`
}
