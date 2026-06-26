import axios from "axios"
import { fetchData } from "../../lib/func.js"
const regex = /^https?:\/\/(?:www\.)?facebook\.com/i

const handler = async (m, { conn, usedPrefix, command, args }) => {
  try {
    if (!args[0]) return m.reply(`Masukan Link! \n\nContoh: \n${usedPrefix + command} https://www.facebook.com/10000123456789/videos/1234567890/`)
    const isLink = args[0].match(regex)
    if (!isLink && !/facebook-download/i.test(command)) return m.reply("Itu bukan link facebook!")
    await conn.loading(m, conn)
    if (/facebook-download/i.test(command)) {
      return await conn.sendFile(m.chat, args[0], "", "", m)
    }
    const response = await fetchData(global.API("ryhar", "/downloader/facebook", { url: args[0] }, "apikey"))

    if (!response.success) {
      return m.reply(response.message || "Gagal mengunduh media dari Facebook.")
    }

    const result = response.data

    const caption = `
*Facebook Downloader*

Likes: ${result.like}
Comments: ${result.comment}
Uploaded: ${result.uploaded}

${result.caption}
    `.trim()

    if (result.details && result.details.length > 1) {
      const list = result.details.map((v, i) => {
        return [`${usedPrefix}facebook-download ${v.rawLink}`, (i + 1).toString(), `Result ke ${i + 1} (${v.size})`]
      })
      await conn.textList(m.chat, `${caption}\n\nTerdapat *${result.details.length} Hasil* \nSilahkan pilih salah satu!`, result.details[0].rawLink, list, m)
    } else {
      await conn.sendFile(m.chat, result.link[0], null, caption, m)
    }
  } finally {
    await conn.loading(m, conn, true)
  }
}
handler.help = ["facebook"]
handler.tags = ["downloader"]
handler.command = /^(fb|facebook(dl)?)$/i
handler.limit = true
export default handler
