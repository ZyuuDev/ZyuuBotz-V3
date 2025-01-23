import { sticker } from '../lib/sticker.js'

let handler = async (m, { conn, command, usedPrefix, text }) => {
    try {
        text = m.quoted && !text ? m.quoted.text: text
        if (!text) return m.reply(`Masukan Text! \n\nContoh : \n${usedPrefix + command} Cuma elaina yang ngertiin aku, semua cewek real sama aja`)
        await global.loading(m, conn)
        let image = global.API('https://brat.caliphdev.com', '/api/brat', { text: text }, null)
        let stiker = await sticker(image, false, global.config.stickpack, global.config.stickauth)
        await conn.sendFile(m.chat, stiker, '', '', m)
    } finally {
        await global.loading(m, conn, true)
    }
}
handler.help = ['brat']
handler.tags = ['sticker']
handler.command = /^(brat)$/i
handler.limit = true
export default handler