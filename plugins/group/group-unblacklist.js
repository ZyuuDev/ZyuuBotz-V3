let handler = async (m, { conn, text, usedPrefix, command }) => {
    text = m.mentionedJid[0] || m?.quoted?.sender || text.replace(/[^0-9]/g, '') + '@s.whatsapp.net'
    if (!text) return conn.reply(m.chat, `Masukan nomor yang ingin kamu hapus blacklistnya! \n\nContoh: \n${usedPrefix + command} 628xxxx`, m)
    let chat = global.db.data.chats[m.chat]
    let data = (await conn.onWhatsApp(text) || {})[0] || {}
    if (!data.exists) return conn.reply(m.chat, 'Nomor tidak valid!', m)
    if (!chat.blacklist.includes(text)) return conn.reply(m.chat, 'Orang ini tidak ada di blacklist!', m)
    if (conn.user.jid == text) return conn.reply(m.chat, 'Tidak bisa blacklist chat!', m)
    chat.blacklist = chat.blacklist.filter(user => user != text)
    await conn.reply(m.chat, `Berhasil menghapus @${text.split('@')[0]} dari blacklist!`, m, { mentions: [text] })
}
handler.help = ['unblacklist']
handler.tags = ['group']
handler.command = /^(unblacklist)$/i
handler.admin = true
handler.group = true
export default handler