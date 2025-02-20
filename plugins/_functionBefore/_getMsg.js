export async function before(m) {
    let chat = global.db.data.chats[m.chat]
    let user = global.db.data.users[m.sender]

    if (!m.sender.endsWith('s.whatsapp.net') || m.fromMe || !m.isGroup || chat.isBanned || chat.mute || user.banned)
        return
    if (typeof chat.store[m.text] !== 'undefined') {
        let { media, caption } = chat.store[m.text]
        conn.readAndComposing(m)

        if (media) {
            await conn.sendFile(m.chat, media, false, caption, m)
        } else {
            await m.reply(caption)
        }
    }
    return !0
}