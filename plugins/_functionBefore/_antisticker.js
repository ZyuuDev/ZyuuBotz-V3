export async function before(m, { isAdmin, isBotAdmin, senderKey }) {
    if (!senderKey.endsWith('s.whatsapp.net') || m.fromMe || !m.isGroup) return 
    let chat = global.db.data.chats[m.chat]
    let isSticker = m.mtype
    if (chat.antiSticker && isSticker === "stickerMessage") {
        if (!isAdmin || isBotAdmin) {
            await this.sendMessage(m.chat, { delete: m.key })
        }
    }
    return !0
}