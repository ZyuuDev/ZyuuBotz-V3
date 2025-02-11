let handler = async (m, { conn, text, usedPrefix, command }) => {
    text = m.mentionedJid[0] || m?.quoted?.sender || text.replace(/[^0-9]/g, '') + '@s.whatsapp.net'
    if (!text) return conn.reply(m.chat, `Masukan nomor yang ingin kamu blacklist! \n\nContoh: \n${usedPrefix + command} 628xxxx`, m)
    let chat = global.db.data.chats[m.chat]
    const data = (await conn.onWhatsApp(text) || {})[0] || {}
    const group = await conn.chats[m.chat]
    if (!data.exists) return conn.reply(m.chat, 'Nomor tidak valid!', m)
    if (chat.blacklist.includes(text)) return conn.reply(m.chat, 'Orang ini sudah ada di blacklist!', m)
    if (conn.user.jid == text) return conn.reply(m.chat, 'Tidak bisa blacklist chat!', m)
    const participants = group.participants || group.metadata.participants
    if (participants.map(v => v.id).includes(text)) {
        chat.blacklist.push(text)
        await conn.groupParticipantsUpdate(m.chat, [text], 'remove')
        await conn.reply(m.chat, `Berhasil menambahkan @${text.split('@')[0]} ke blacklist!`, m, { mentions: [text] })
    } else {
        chat.blacklist.push(text)
        await conn.reply(m.chat, `Berhasil menambahkan @${text.split('@')[0]} ke blacklist!`, m, { mentions: [text] })
    }
}

handler.help = ['blacklist'] 
handler.tags = ['group']
handler.command = /^(blacklist)$/i
handler.admin = true
handler.group = true
export default handler