export async function before(m, { senderKey }) {
    if (!senderKey.endsWith('s.whatsapp.net') || !m.isGroup || m.fromMe) return
    let chat = global.db.data.chats[m.chat]
    if (!chat.viewOnce && (m.mtype == 'viewOnceMessageV2' || m.mtype.hasOwnProperty("viewOnce"))) {
        let buffer = await m.download()
        let caption = m.message.viewOnce || m.viewOnce || ''
        
        if (caption.toLowerCase().includes('x')) {
            return m.reply('Not allowed by user')
        }
        
        conn.readAndComposing(m)

        await this.sendFile(m.chat, buffer, null, caption, m)
    }
    return !0
}