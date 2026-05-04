import { plugins } from "../../lib/plugins.js"
import { timeAgo } from "../../lib/func.js"

const MIN_TOTAL_CALLS = 2

function buildErrorRanking() {
  const stats = global.db.data.stats
  return Object.entries(stats)
    .filter(([, val]) => {
      if (!val || typeof val.total !== "number" || val.total < MIN_TOTAL_CALLS) return false
      return val.total - (val.success || 0) > 0
    })
    .map(([key, val]) => {
      const errorCount = val.total - (val.success || 0)
      const rate = (errorCount / val.total) * 100
      const rawName = Array.isArray(plugins[key]?.help) ? plugins[key]?.help?.join(" & ") : plugins[key]?.help || key
      const name = rawName.includes("-") && rawName.endsWith(".js") ? rawName.split("-")[1].replace(".js", "") : rawName
      return { pluginKey: key, name, total: val.total, errors: errorCount, rate, logs: Array.isArray(val.errors) ? val.errors : [] }
    })
    .sort((a, b) => b.rate - a.rate)
    .map((entry, idx) => ({ rank: idx + 1, ...entry }))
}

function buildSummaryRows(list, usedPrefix) {
  return list.map(({ rank, name, total, errors, rate }) => [
    `${usedPrefix}toperror ${rank}`,
    rank.toString(),
    `${name}\nError: ${errors}/${total}  |  Rate: ${rate.toFixed(1)}%`,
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
    if (!ranking.length) return m.reply("Tidak ada fitur yang mengalami error.")
    const top15 = ranking.slice(0, 15)
    const caption = `*Top Error Features*\nDiurutkan berdasarkan persentase error\n\nTotal fitur bermasalah: *${ranking.length}*\n_Pilih nomor untuk melihat log detail._`
    return conn.textList(m.chat, caption, false, buildSummaryRows(top15, usedPrefix), m)
  }

  const num = parseInt(args[0])
  if (isNaN(num) || num < 1) return m.reply(`Masukkan nomor yang valid.\nContoh: *${usedPrefix}toperror 1*`)

  const entry = ranking[num - 1]
  if (!entry) return m.reply(`Tidak ada fitur di nomor *${num}*.\nTotal fitur dengan error: *${ranking.length}*`)

  const caption = `*Detail Error — ${entry.name}*\n\nError Rate : *${entry.rate.toFixed(1)}%*\nError / Total : ${entry.errors} / ${entry.total}`
  if (!entry.logs.length) return m.reply(`${caption}\n\n_Belum ada log error tersimpan untuk fitur ini._`)

  return conn.textList(m.chat, caption, false, buildDetailRows(entry, usedPrefix), m)
}

handler.help = ["toperror"]
handler.tags = ["info"]
handler.command = /^toperror$/i

export default handler
