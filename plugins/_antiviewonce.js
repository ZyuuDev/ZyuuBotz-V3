export async function before(m) {
    if (m.isBaileys || m.fromMe) return
    let chat = global.db.data.chats[m.chat]
    let setting = global.db.data.settings[this.user.jid]
    if (!m.isGroup) return
    if (chat.viewonce && /viewOnce/.test(m.mtype)) {
        let mtype = Object.keys(m.quoted.message)[0]
        let buffer = await m.download()
        let caption = m.message[mtype].caption || ''
        
        if (caption.toLowerCase().includes('×')) {
            return m.reply('Not allowed by user')
        }
        
        if (setting.composing)
            await this.sendPresenceUpdate('composing', m.chat)
        if (setting.autoread)
            await this.readMessages([m.key])

        await this.sendFile(m.chat, buffer, null, caption, m)
    }
    return !0
}