import { sticker } from '../../lib/sticker.js'

let handler = async (m, { conn, command, usedPrefix, text }) => {
    try {
        text = m.quoted && !text ? m.quoted.text: text
        if (!text) return m.reply(`Masukan Text! \n\nContoh : \n${usedPrefix + command} Hello World | white | black`)
        const [text, backgroundColor, textColor] = text.split('|')
        await conn.loading(m, conn)
        let image = `https://api.ryhar.my.id//api/maker/brat?text=${encodeURIComponent(text)}&backgroundColor=${backgroundColor}&textColor=${textColor}&apikey=${global.RyAPI}`
        let stiker = await sticker(image, false, global.config.stickpack, global.config.stickauth)
        await conn.sendFile(m.chat, stiker, '', '', m)
    } finally {
        await conn.loading(m, conn, true)
    }
}
handler.help = ['brat']
handler.tags = ['sticker']
handler.command = /^(brat)$/i
handler.limit = true
export default handler