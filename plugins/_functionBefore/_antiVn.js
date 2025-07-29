export async function before(m, { isAdmin, isBotAdmin, senderKey }) {
    if (!senderKey.endsWith('s.whatsapp.net') || m.fromMe || !m.isGroup) return
    let isVn = m.mtype
    let chat = global.db.data.chats[m.chat]
    if (chat.antiVn) {
        if (/opus/i.test(isVn)) {
            if (!isAdmin || isBotAdmin) {
                this.sendMessage(m.chat, { delete: m.key })
            }
        }
    }
    return !0
}