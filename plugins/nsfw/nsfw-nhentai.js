import axios from "axios"
import { toPDFv2 } from "../../lib/converter.js"
import { isNumber } from "../../lib/autoScedule.js"
import { extractImageThumb } from "@whiskeysockets/baileys"

let handler = async (m, { conn, usedPrefix, command, text }) => {
  try {
    if (!text) return m.reply(`Masukan kode nuclear! \n\nContoh: \n${usedPrefix + command} 405397`)
    if (isNumber(text)) return m.reply(`Hanya nomor!`)
    await conn.loading(m, conn)
    const url = "https://nhentai.net/g/" + text
    const { data } = await axios.get(global.API("ryhar", "/api/nsfw/nhentai-detail", { url }, "apikey"))
    const { result } = data
    if (!result) return m.reply("Kode tidak valid!")

    const jpegThumbnail = await extractImageThumb((await conn.getFile(result.thumbnail)).data)
    const images = result.images.map((url) => "https://external-content.duckduckgo.com/iu/?u=" + url)
    const pdf = await toPDFv2(images, conn, { margin: 10, orientation: "portrait", format: "a4" })
    const ephemeral = conn.chats[m.chat]?.metadata?.ephemeralDuration || conn.chats[m.chat]?.ephemeralDuration || false
    await conn.sendMessage(m.chat, { document: pdf, jpegThumbnail, fileName: result.title + ".pdf", mimetype: "application/pdf" }, { quoted: m, ephemeralExpiration: ephemeral })
  } catch {
    m.reply(`Tidak dapat menemukan kode *${text}*`)
  } finally {
    await conn.loading(m, conn, true)
  }
}
handler.help = ["nhentai"]
handler.tags = ["nsfw", "premium"]
handler.command = /^(nhentai)$/i
handler.premium = true
handler.nsfw = true
handler.age = 18
export default handler
