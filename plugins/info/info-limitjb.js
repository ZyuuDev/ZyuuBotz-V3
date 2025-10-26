import { checkUser } from "../../lib/checkUser.js"

let handler = async (m, { conn, senderKey }) => {
  let who = m.isGroup ? m.mentionedJid[0] || senderKey : senderKey
  const quotedKey = await checkUser(conn, who)
  if (!quotedKey) return m.reply("Gagal mendeteksi pengguna.")

  const user = global.db.data.users[quotedKey]
  if (!user) return m.reply("Pengguna tidak ada di dalam database.")

  const developerList = global.config.owner.filter(([number, _, isDev]) => number && isDev).map(([number]) => number)
  const ownerList = global.config.owner.filter(([number, _, isDev]) => number && !isDev).map(([number]) => number)
  const botId = conn.decodeJid(global.conn?.user?.id)

  const normalize = (v) => (v.endsWith("@s.whatsapp.net") ? v : v.replace(/[^0-9]/g, "") + "@s.whatsapp.net")

  const isMods = [botId, ...developerList.map(normalize)].includes(quotedKey)
  const isOwner = m.fromMe || isMods || [botId, ...ownerList.map(normalize)].includes(quotedKey)
  const isPrems = isOwner || (user.premiumTime && new Date() - user.premiumTime < 0)

  const jbEntries = Object.entries(global.db.data?.bots?.jadibot || {})

  const activeBots = await Promise.all(
    jbEntries
      .filter(([_, val]) => val.owner === quotedKey)
      .map(async ([keyBy, val]) => {
        let tag = keyBy
        try {
          tag = await conn.tagUser(keyBy)
        } catch {}
        const uptime = val.lastConnected ? fmtUptime(Date.now() - val.lastConnected) : val.connectedAt ? fmtUptime(Date.now() - val.connectedAt) : "-"
        return `*${tag}*\nUptime : ${uptime}\nLink : wa.me/${keyBy.split("@")[0]}`
      })
  )

  m.reply(
    `👤 *${user.registered ? user.name : await conn.getName(quotedKey)}*
▧ Status : ${isMods ? "Developer" : isOwner ? "Owner" : isPrems ? "Premium" : user.level > 999 ? "Elite User" : "Free User"}
▧ Limit JB : ${user.limitjb} JB

🤖 *Bot aktif:*
${activeBots.join("\n\n") || "Tidak ada bot aktif"}`
  )
}

handler.help = ["limitjb"]
handler.tags = ["info"]
handler.command = /^(limit(jb|jadibot))$/i
export default handler

function fmtUptime(ms) {
  const s = Math.max(1, (ms / 1000) | 0)
  const h = (s / 3600) | 0
  const m = ((s % 3600) / 60) | 0
  const sc = s % 60
  return `${h}h ${m}m ${sc}s`
}
