import axios from "axios"

const handler = async (m, { conn, text, usedPrefix, command }) => {
    if (!text) return m.reply(`Masukan Link Youtube!\n\nContoh:\n${usedPrefix + command} https://www.youtube.com/watch?v=6hQVWfl9N8w`)
    if (!text.match(/(?:https?:\/{2})?(?:w{3}\.)?youtu(?:be)?\.(?:com|be)(?:\/watch\?v=|\/)([0-9A-Za-z_-]{11})/g)) return m.reply("Itu bukan link Youtube!")
    if (!conn.youtube) conn.youtube = {}
    if (conn.youtube[text]) return m.reply("Sedang mendownload video, silahkan tunggu sebentar")
    conn.youtube[text] = true
    try {
        await conn.loading(m, conn)
        const res = await axios.get(global.API("ryhar", "/api/downloader/youtube-video", { url: text }, "apikey"))
        if (!res.success) throw res.message
        const { result } = res.data
        const buffer = await conn.getFile(result.link)
        await conn.sendFile(m.chat, buffer.data, "", result.title, m, false, { mimetype: "video/mp4" })
    } finally {
        await conn.loading(m, conn, true)
        delete conn.youtube[text]
    }
}
handler.help = ["ytmp4"]
handler.tags = ["downloader"]
handler.command = /^((yt|youtube)(mp4|video))$/i
handler.limit = true
export default handler