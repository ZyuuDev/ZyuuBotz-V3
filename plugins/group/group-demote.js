import { areJidsSameUser } from '@whiskeysockets/baileys'
import { checkUser } from "../../lib/checkUser.js"

let handler = async (m, { conn, participants }) => {
    let user = m.mentionedJid && m.mentionedJid[0]

    const quotedKey = await checkUser(conn, user)

    if (!quotedKey) return m.reply('Tag orang yang mau di Demote!')
    await conn.groupParticipantsUpdate(m.chat, [quotedKey], 'demote')
    m.reply('Succes')
}
handler.help = ['demote']
handler.tags = ['group']
handler.command = /^(demote)$/i

handler.admin = true
handler.group = true
handler.botAdmin = true

export default handler