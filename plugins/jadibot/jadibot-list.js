import { canon } from "../../lib/jadibot.js"

let handler = async (m, { conn, usedPrefix, isMods, senderKey }) => {
  if (!global.conns) global.conns = []
  if (!global.jadibotMap) global.jadibotMap = new Map()

  const bot = global.db.data.bots

  const rows = []
  const seen = new Set()

  const pushRow = (meta, keyRaw) => {
    try {
      const jidNum = meta?.jid ? canon(meta.jid) : ""
      const keyNum = keyRaw ? canon(keyRaw) : ""

      // Ini akan selalu cocok dengan database
      const num = jidNum || keyNum

      if (!num || seen.has(num)) return
      seen.add(num)

      if (!isMods && bot.jadibot?.[num]?.owner !== senderKey) return

      const store = bot.jadibot?.[num] || {}
      const aktif = store.aktif ?? false
      const owner = store.owner || "?"

      rows.push({
        name: meta?.name || jidNum || keyNum || num,
        num,
        aktif,
        owner,
        // dst...
      })
    } catch (e) {
      console.error("Error processing bot row:", e)
    }
  }

  if (global.jadibotMap instanceof Map) {
    for (const [key, meta] of global.jadibotMap.entries()) {
      pushRow(meta, key)
    }
  } else {
    for (const key of Object.keys(global.jadibotMap)) {
      pushRow(global.jadibotMap[key], key)
    }
  }

  if (bot.jadibot) {
    for (const key of Object.keys(bot.jadibot)) {
      const num = canon(key)
      if (seen.has(num)) continue

      if (!isMods && bot.jadibot[key]?.owner !== senderKey) continue

      const expMs = Number(bot.jadibot[key]?.expiredAt || 0)
      const aktif = bot.jadibot[key]?.aktif ?? false
      const owner = bot.jadibot[key]?.owner || "?"

      rows.push({
        name: num,
        num: num,
        up: "-",
        left: expMs ? humanLeft(expMs) : "∞",
        until: expMs ? fmtDate(expMs) : "∞",
        aktif: aktif,
        owner: owner,
        expMs: expMs,
      })
      seen.add(num)
    }
  }

  if (!rows.length) {
    const alive = global.conns.filter((c) => c?.user?.id)
    for (const c of alive) {
      try {
        const num = canon(conn.decodeJid(c.user?.id) || "")
        if (!num || seen.has(num)) continue

        if (!isMods && bot.jadibot?.[num]?.owner !== senderKey) continue

        const name = c.user?.name || conn.decodeJid(c.user?.id) || num
        rows.push({
          name,
          num,
          up: "-",
          left: "?",
          until: "?",
          aktif: true,
          owner: bot.jadibot?.[num]?.owner || "?",
          expMs: 0,
        })
        seen.add(num)
      } catch (e) {
        console.error("Error processing conn:", e)
      }
    }
  }

  if (!rows.length) {
    return conn.reply(m.chat, `❌ ${isMods ? "Tidak ada sub-bot aktif" : "Kamu tidak memiliki sub-bot aktif"}.\n\n_Buat jadibot dengan:_\n*${usedPrefix}jadibot 62xxxxxxxxxx*`, m)
  }

  rows.sort((a, b) => {
    if (a.aktif && !b.aktif) return -1
    if (!a.aktif && b.aktif) return 1

    if (a.expMs && b.expMs) return a.expMs - b.expMs
    if (a.expMs) return -1
    if (b.expMs) return 1

    return 0
  })

  const totalActive = rows.filter((r) => r.aktif).length
  const totalInactive = rows.length - totalActive

  const header = [`*📋 Daftar JadiBot ${isMods ? "Aktif" : "Milikmu"}*`, ``, `📊 Total: ${rows.length} bot`, `✅ Aktif: ${totalActive} | ❌ Tidak Aktif: ${totalInactive}`, ``, ``].join("\n")

  const botList = rows
    .map((r, i) => {
      const statusIcon = r.aktif ? "✅" : "❌"
      const expiredWarning = r.left === "expired" ? " ⚠️" : ""

      return [``, `*${i + 1}.* *${r.name}* ( ${statusIcon} )`, `Link: wa.me/${r.num}`, `Uptime: ${r.up}`, `Sisa: ${r.left}${expiredWarning}`, `Expired: ${r.until}`, isMods ? `Owner: ${r.owner}` : ""].filter(Boolean).join("\n")
    })
    .join("\n\n")

  const footer = [``, ``, ``, `💡 *Tips:*`, `• Reconnect bot: *${usedPrefix}reconnect*`, `• Perpanjang bot: *${usedPrefix}perpanjangbot 10hari*`, `• Stop bot: *${usedPrefix}stopjadibot*`].join("\n")

  const msg = header + botList + footer

  await conn.reply(m.chat, msg, m)
}

handler.help = ["listjadibot"]
handler.tags = ["jadibot"]
handler.command = /^(listjadibot|listbot|listjadibotaktif|listbotaktif|jadibotlist)$/i

export default handler

function fmtUptime(ms) {
  const s = Math.max(1, Math.floor(ms / 1000))
  const d = Math.floor(s / 86400)
  const h = Math.floor((s % 86400) / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sc = s % 60

  if (d > 0) return `${d}d ${h}h ${m}m`
  if (h > 0) return `${h}h ${m}m ${sc}s`
  if (m > 0) return `${m}m ${sc}s`
  return `${sc}s`
}

function humanLeft(ts) {
  const left = ts - Date.now()
  if (left <= 0) return "expired"

  const s = Math.floor(left / 1000)
  const d = Math.floor(s / 86400)
  const h = Math.floor((s % 86400) / 3600)
  const m = Math.floor((s % 3600) / 60)

  if (d > 0) return `${d}d ${h}h`
  if (h > 0) return `${h}h ${m}m`
  if (m > 0) return `${m}m`
  return "< 1m"
}

function fmtDate(ts) {
  try {
    const d = new Date(Number(ts))
    if (isNaN(d.getTime())) return String(ts)

    return d.toLocaleString("id-ID", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
  } catch (e) {
    return String(ts)
  }
}
