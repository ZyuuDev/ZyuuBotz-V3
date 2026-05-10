import { plugins } from "../../lib/plugins.js"
import { timeAgo, fetchData } from "../../lib/func.js"
import moment from "moment-timezone"

function buildErrorRanking(filterType) {
  const stats = global.db.data.stats
  let startMs = 0
  let label = ""

  if (filterType === "today") {
    startMs = moment.tz(process.env.TIMEZONE).startOf("day").valueOf()
    label = "Hari Ini"
  } else if (filterType === "3d") {
    startMs = moment.tz(process.env.TIMEZONE).subtract(3, "days").valueOf()
    label = "3 Hari Terakhir"
  } else if (filterType === "7d") {
    startMs = moment.tz(process.env.TIMEZONE).subtract(7, "days").valueOf()
    label = "Seminggu Terakhir"
  } else if (filterType === "30d") {
    startMs = moment.tz(process.env.TIMEZONE).subtract(30, "days").valueOf()
    label = "Sebulan Terakhir"
  } else if (filterType === "all") {
    startMs = 0
    label = "Semua Waktu"
  }

  const ranking = Object.entries(stats)
    .map(([key, val]) => {
      if (!val || !Array.isArray(val.errors)) return null
      const filteredErrors = val.errors.filter((e) => typeof e.timestamp === "number" && e.timestamp >= startMs)
      if (!filteredErrors.length) return null
      const rawName = Array.isArray(plugins[key]?.help) ? plugins[key]?.help?.join(" & ") : plugins[key]?.help || key
      const name = rawName.includes("-") && rawName.endsWith(".js") ? rawName.split("-")[1].replace(".js", "") : rawName
      return { pluginKey: key, name, count: filteredErrors.length, logs: filteredErrors }
    })
    .filter(Boolean)
    .sort((a, b) => b.count - a.count)
    .map((entry, idx) => ({ rank: idx + 1, ...entry }))

  return { ranking, label, filterType }
}

function buildSummaryRows(list, usedPrefix, filterType) {
  return list.map(({ rank, name, count }) => [
    `${usedPrefix}toperror ${filterType} ${rank}`,
    rank.toString(),
    `${name}\nError: ${count}`,
  ])
}

let handler = async (m, { conn, args, usedPrefix, text }) => {
  let strSearch = (text || "").trim().toLowerCase()
  let filterType = ""

  if (/semua|all/i.test(strSearch)) { filterType = "all"; strSearch = strSearch.replace(/semua|all/i, "").trim() }
  else if (/1? ?bulan|sebulan|30 ?hari|30d/i.test(strSearch)) { filterType = "30d"; strSearch = strSearch.replace(/1? ?bulan|sebulan|30 ?hari|30d/i, "").trim() }
  else if (/1? ?minggu|seminggu|7 ?hari|7d/i.test(strSearch)) { filterType = "7d"; strSearch = strSearch.replace(/1? ?minggu|seminggu|7 ?hari|7d/i, "").trim() }
  else if (/3 ?hari|3d/i.test(strSearch)) { filterType = "3d"; strSearch = strSearch.replace(/3 ?hari|3d/i, "").trim() }
  else if (/hari ini|today|1d/i.test(strSearch)) { filterType = "today"; strSearch = strSearch.replace(/hari ini|today|1d/i, "").trim() }

  const numInt = parseInt(strSearch)

  if (!text) {
      const listTime = [
          [`${usedPrefix}toperror today`, "1", "Hari Ini (1 Hari)"],
          [`${usedPrefix}toperror 3d`, "2", "3 Hari Terakhir"],
          [`${usedPrefix}toperror 7d`, "3", "7 Hari Terakhir"],
          [`${usedPrefix}toperror 30d`, "4", "30 Hari Terakhir"],
          [`${usedPrefix}toperror all`, "5", "Semua Waktu"]
      ]
      return conn.textList(m.chat, "⚙️ *Top Error Menu*\n\nSilakan pilih rentang waktu riwayat fitur yang bermasalah pada list di bawah ini.", false, listTime, m)
  }

  if (!filterType) filterType = "today"
  
  const { ranking, label } = buildErrorRanking(filterType)

  if (isNaN(numInt) || numInt < 1) {
    if (!ranking.length) return m.reply(`Tidak ada error untuk rentang: *${label}*.`)
    const top15 = ranking.slice(0, 15)
    const tanggal = moment.tz(process.env.TIMEZONE).format("DD/MM/YYYY")
    const caption = `*Top Error — ${label}*\nTanggal: ${tanggal}\nDiurutkan berdasarkan jumlah error\n\nTotal fitur bermasalah: *${ranking.length}*\n_Pilih nomor untuk melihat log detail beserta saran solusi._`
    return conn.textList(m.chat, caption, false, buildSummaryRows(top15, usedPrefix, filterType), m)
  }

  const entry = ranking[numInt - 1]
  if (!entry) return m.reply(`Tidak ada fitur di nomor *${numInt}* untuk rentang *${label}*.\nTotal fitur: *${ranking.length}*`)

  const caption = `*Detail Error — ${entry.name}*\n\nRentang : *${label}*\nError Tercatat : *${entry.count}*`
  if (!entry.logs.length) return m.reply(`${caption}\n\n_Belum ada log error tersimpan untuk fitur ini._`)

  await conn.loading(m, conn)
  
  let detailText = `${caption}\n\n`
  let logsText = ""
  
  entry.logs.slice(0, 5).forEach((log, idx) => {
    const time = typeof log.timestamp === "number" ? timeAgo(log.timestamp) : "Unknown"
    const sender = log.sender ? log.sender.replace("@s.whatsapp.net", "") : "?"
    const cmd = log.command || "-"
    const errLine = log.message ? log.message.split("\n")[0] : "No message"
    logsText += `${idx + 1}. \nWaktu  : ${time}\nSender : ${sender}\nCmd    : ${cmd}\nError  : ${errLine}\n\n`
  })
  
  detailText += logsText

  try {
      const prompt = `Berikut adalah log error dari fitur ${entry.name} di Node.js:\n\n${logsText}\nTolong berikan analisis singkat dan solusi teknis untuk memperbaiki error tersebut dalam bahasa yang mudah dipahami developer.`
      const bodyPayload = {
          text: prompt,
          history: []
      }
      
      const aiResponse = await fetchData(global.API("ryhar", "/ai/qwen-ai", {}, "apikey"), bodyPayload, "POST")
      if (aiResponse && aiResponse.success && aiResponse.data) {
          detailText += `*💡 Analisis & Solusi AI (Qwen-AI):*\n${aiResponse.data}`
      } else {
          detailText += `_Gagal mengambil analisa AI._`
      }
  } catch (err) {
      detailText += `_Gagal menghubungi server AI untuk meminta solusi._`
  }

  await conn.loading(m, conn, true)
  return m.reply(detailText.trim())
}

handler.help = ["toperror"]
handler.tags = ["info"]
handler.command = /^toperror$/i

export default handler
