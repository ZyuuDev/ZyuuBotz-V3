const { proto, generateWAMessage, areJidsSameUser } = (await import('@whiskeysockets/baileys')).default
import { checkUser } from '../../lib/checkUser.js'
export async function before(m, chatUpdate) {
    try {
        const senderKey = await checkUser(conn, m.sender)
        if (!senderKey.endsWith('s.whatsapp.net') || m.fromMe) return
        const user = global.db.data.users[senderKey]
        const isMods = [conn.decodeJid(global.conn.user.id), ...global.config.owner.filter(([number, _, isDeveloper]) => number && isDeveloper).map(([number]) => number)].map(v => v.replace(/[^0-9]/g, '') + '@s.whatsapp.net').includes(senderKey)
        const isOwner = m.fromMe || isMods || [conn.decodeJid(global.conn.user.id), ...global.config.owner.filter(([number, _, isDeveloper]) => number && !isDeveloper).map(([number]) => number)].map(v => v.replace(/[^0-9]/g, '') + '@s.whatsapp.net').includes(senderKey)
        const isPrems =  isOwner || new Date() - user.premiumTime < 0

        if (m.fromMe || !m.message || !isPrems || !m.msg.fileSha256) return

        global.db.data.users[senderKey].sticker = global.db.data.users[senderKey].sticker || {}

        const fileHash = Buffer.from(m.msg.fileSha256).toString('base64')
        const userStickerData = global.db.data.users[senderKey].sticker

        if (!(fileHash in userStickerData)) return

        let hash = userStickerData[fileHash]
        let { text, mentionedJid } = hash

        let messages = await generateWAMessage(m.chat, { text, mentions: mentionedJid }, {
            userJid: this.user.id,
            quoted: m.quoted && m.quoted.fakeObj
        })

        messages.key.fromMe = areJidsSameUser(senderKey, this.user.id)
        messages.key.id = m.key.id
        messages.pushName = m.pushName

        if (m.isGroup) messages.participant = senderKey

        let msg = {
            ...chatUpdate,
            messages: [proto.WebMessageInfo.fromObject(messages)],
            type: 'append'
        }

        this.ev.emit('messages.upsert', msg)
    } catch (error) {
        console.error('Error processing message:', error)
    }
}
