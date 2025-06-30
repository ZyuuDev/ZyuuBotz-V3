let handler = async (m, { conn, usedPrefix, command, text }) => {
    if (!text) return conn.reply(m.chat, `Masukan prompt!\n\nContoh:\n${usedPrefix + command} A beautiful sunset over the mountains`, m)
    try {
        await conn.loading(m, conn)
        const imageLink = global.API("ryhar", "/api/features/ai/text-to-image", { prompt: text }, "apikey")
        await conn.sendFile(m.chat, imageLink, 'image.png', `*Prompt:* ${text}`, m)
    } finally {
        await conn.loading(m, conn, true)
    }
}
handler.help = ['txt2img']
handler.tags = ['ai']
handler.command = /^((text|txt)(2|to)(img|image))$/i
handler.limit = true
export default handler