import { checkUser } from "../../lib/checkUser.js"

let handler = async (m, { conn, senderKey }) => {
  let who
  if (m.isGroup) who = m.mentionedJid[0] ? m.mentionedJid[0] : senderKey
  else who = senderKey

  const quotedKey = await checkUser(conn, who)

  const user = global.db.data.users[quotedKey]
  if (typeof user == "undefined") return m.reply("Pengguna Tidak Ada Didalam Database")
  const normalizeJid = (num) => num.replace(/\D/g, "") + "@s.whatsapp.net"
  const devs = new Set(global.config.owner.filter(([_, __, isDeveloper]) => isDeveloper).map(([num]) => normalizeJid(num)))
  const nonDevs = new Set(global.config.owner.filter(([_, __, isDeveloper]) => !isDeveloper).map(([num]) => normalizeJid(num)))

  const jadibotOwner = new Set(
    Object.values(global.db.data.bots?.jadibot || {})
      .filter((v) => v?.owner)
      .map((v) => normalizeJid(v.owner))
  )

  const isMods = devs.has(quotedKey)
  const isOwner = this?.__isSubBot || m.fromMe || isMods || nonDevs.has(quotedKey) || jadibotOwner.has(quotedKey)

  const userData = global.db.data.users?.[quotedKey]
  const premiumTime = userData?.premiumTime || 0
  const isPrems = isOwner || Date.now() < premiumTime
  m.reply(
    `
❏ Username : ${user.registered ? user.name : conn.getName(quotedKey)}
▧ Status : ${isMods ? "Developer" : isOwner ? "Owner" : isPrems ? "Premium User" : user.level > 999 ? "Elite User" : "Free User"}
▧ Limit : ${isPrems ? "Unlimited" : user.limit} / 1000

▧ Command : ${isPrems ? "Unlimited" : user.commandLimit - user.command} / ${user.commandLimit}
▧ Total Command : ${user.command + user.commandTotal}
`.trim()
  )
}
handler.help = ["limit"]
handler.tags = ["xp"]
handler.command = /^(limit)$/i
export default handler
