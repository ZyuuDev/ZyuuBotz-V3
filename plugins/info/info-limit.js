import { checkUser } from "../../lib/checkUser.js"

let handler = async (m, { conn, senderKey }) => {
    let who
    if (m.isGroup) who = m.mentionedJid[0] ? m.mentionedJid[0] : senderKey
    else who = senderKey

    const quotedKey = await checkUser(conn, who)

    const user = global.db.data.users[quotedKey]
    if (typeof user == 'undefined') return m.reply('Pengguna Tidak Ada Didalam Database')
    const isMods = [conn.decodeJid(global.conn.user.id), ...global.config.owner.filter(([number, _, isDeveloper]) => number && isDeveloper).map(([number]) => number)].map(v => v.replace(/[^0-9]/g, '') + '@s.whatsapp.net').includes(quotedKey)
    const isOwner = m.fromMe || isMods || [conn.decodeJid(global.conn.user.id), ...global.config.owner.filter(([number, _, isDeveloper]) => number && !isDeveloper).map(([number]) => number)].map(v => v.replace(/[^0-9]/g, '') + '@s.whatsapp.net').includes(quotedKey)
    const isPrems =  isOwner || new Date() - user.premiumTime < 0
    m.reply(`
❏ Username : ${user.registered ? user.name : conn.getName(quotedKey)}
▧ Status : ${isMods ? 'Developer' : isOwner ? 'Owner' : isPrems ? 'Premium User' : user.level > 999 ? 'Elite User' : 'Free User'}
▧ Limit : ${isPrems ? 'Unlimited' : user.limit} / 1000

▧ Command : ${isPrems ? 'Unlimited' : (user.commandLimit - user.command)} / ${user.commandLimit}
▧ Total Command : ${user.command + user.commandTotal}
`.trim())
}
handler.help = ['limit']
handler.tags = ['xp']
handler.command = /^(limit)$/i
export default handler 