import { plugins } from "../../lib/plugins.js"
import { timeAgo } from "../../lib/func.js"
import moment from "moment-timezone"

function buildErrorRanking() {
  const stats = global.db.data.stats
  const todayStart = moment.tz(process.env.TIMEZONE).startOf("day").valueOf()

  return Object.entries(stats)
    .map(([key, val]) => {
      if (!val || !Array.isArray(val.errors)) return null
      const todayErrors = val.errors.filter((e) => typeof e.timestamp === "number" && e.timestamp >= todayStart)
      if (!todayErrors.length) return null
      const rawName = Array.isArray(plugins[key]?.help) ? plugins[key]?.help?.join(" & ") : plugins[key]?.help || key
      const name = rawName.includes("-") && rawName.endsWith(".js") ? rawName.split("-")[1].replace(".js", "") : rawName
      return { pluginKey: key, name, todayCount: todayErrors.length, logs: val.errors }
    })
    .filter(Boolean)
    .sort((a, b) => b.todayCount - a.todayCount)
    .map((entry, idx) => ({ rank: idx + 1, ...entry }))
}

function buildSummaryRows(list, usedPrefix) {
  return list.map(({ rank, name, todayCount }) => [
    `${usedPrefix}toperror ${rank}`,
    rank.toString(),
    `${name}\nError hari ini: ${todayCount}`,
  ])
}

function buildDetailRows(entry, usedPrefix) {
  if (!entry.logs.length) return []
  return entry.logs.map((log, idx) => {
    const time = typeof log.timestamp === "number" ? timeAgo(log.timestamp) : "Unknown"
    const sender = log.sender ? log.sender.replace("@s.whatsapp.net", "") : "?"
    const cmd = log.command || "-"
    const errLine = log.message ? log.message.split("\n")[0] : "No message"
    return [
      `${usedPrefix}toperror ${entry.rank}`,
      (idx + 1).toString(),
      `Waktu  : ${time}\nSender : ${sender}\nCmd    : ${cmd}\nError  : ${errLine}`,
    ]
  })
}

let handler = async (m, { conn, args, usedPrefix }) => {
  const ranking = buildErrorRanking()

  if (!args[0]) {
    if (!ranking.length) return m.reply("Tidak ada error hari ini.")
    const top15 = ranking.slice(0, 15)
    const tanggal = moment.tz(process.env.TIMEZONE).format("DD/MM/YYYY")
    const caption = `*Top Error Hari Ini — ${tanggal}*\nDiurutkan berdasarkan jumlah error hari ini\n\nTotal fitur bermasalah: *${ranking.length}*\n_Pilih nomor untuk melihat log detail._`
    return conn.textList(m.chat, caption, false, buildSummaryRows(top15, usedPrefix), m)
  }

  const num = parseInt(args[0])
  if (isNaN(num) || num < 1) return m.reply(`Masukkan nomor yang valid.\nContoh: *${usedPrefix}toperror 1*`)

  const entry = ranking[num - 1]
  if (!entry) return m.reply(`Tidak ada fitur di nomor *${num}*.\nTotal fitur dengan error hari ini: *${ranking.length}*`)

  const caption = `*Detail Error — ${entry.name}*\n\nError hari ini : *${entry.todayCount}*`
  if (!entry.logs.length) return m.reply(`${caption}\n\n_Belum ada log error tersimpan untuk fitur ini._`)

  return conn.textList(m.chat, caption, false, buildDetailRows(entry, usedPrefix), m)
}

handler.help = ["toperror"]
handler.tags = ["info"]
handler.command = /^toperror$/i

export default handler
