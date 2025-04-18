import axios from "axios"
import { toAudio } from "../../lib/converter.js"

let handler = async (m, { conn, text, usedPrefix, command }) => {
    if (!text) return m.reply(`Masukan Link Youtube!\n\nContoh:\n${usedPrefix + command} https://www.youtube.com/watch?v=6hQVWfl9N8w`)
    if (!text.match(/(?:https?:\/{2})?(?:w{3}\.)?youtu(?:be)?\.(?:com|be)(?:\/watch\?v=|\/)([0-9A-Za-z_-]{11})/g)) return m.reply("Itu bukan link Youtube!")
    if (!conn.youtube) conn.youtube = {}
    if (conn.youtube[text]) return m.reply("Sedang mendownload audio, silahkan tunggu sebentar")
    conn.youtube[text] = true
    try {
        await conn.loading(m, conn)
        let res = await axios.get(global.API("https://api.ryzendesu.vip", "/api/downloader/ytmp4", { url: text }))
        if (res.status !== 200) throw res
        let { data } = res
        let caption = `
*Judul :* ${data.title}
*Durasi :* ${data.lengthSeconds} Detik
*Views :* ${data.views} views
*Upload :* ${data.uploadDate}
`.trim()
        let chat = await conn.adReply(m.chat, caption, data.title, data.description, data.thumbnail, text, m)
        let videoBuffer = await conn.getFile(data.url)
        let audio = await toAudio(videoBuffer.data)
        await conn.sendFile(m.chat, audio.data, "", "", chat, false, { mimetype: "audio/mpeg" })
    } finally {
        await conn.loading(m, conn, true)
        delete conn.youtube[text]
    }
}
handler.help = ["ytmp3"]
handler.tags = ["downloader"]
handler.command = /^((yt|youtube)(mp3|audio))$/i
handler.limit = true
export default handler