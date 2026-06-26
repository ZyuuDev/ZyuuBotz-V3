import { fetchData } from "../../lib/func.js"
const regex = /^https?:\/\/(?:www\.)?(?:twitter\.com|x\.com)/i

const handler = async (m, { conn, args, usedPrefix, command }) => {
  try {
    if (!args[0]) return m.reply(`Masukan Urls!\n\nContoh:\n${usedPrefix + command} https://x.com/username/status/1234567890`)
    const isLink = args[0].match(regex)
    if (!isLink && !/twitter-download/i.test(command)) return m.reply("Itu bukan link twitter/x!")
    await conn.loading(m, conn)
    if (/twitter-download/i.test(command)) {
      return await conn.sendFile(m.chat, args[0], "", "", m)
    }
    const response = await fetchData(global.API("ryhar", "/downloader/twitter", { url: args[0] }, "apikey"))

    if (!response.success) {
      return m.reply(response.message || "Gagal mengunduh media dari Twitter/X.")
    }

    const result = response.data

    const caption = `
*Twitter Downloader*

Likes: ${result.like}
Comments: ${result.comment}
Uploaded: ${result.uploaded}

${result.caption}
    `.trim()

    if (result.details && result.details.length > 1) {
      const list = result.details.map((v, i) => {
        return [`${usedPrefix}twitter-download ${v.rawLink}`, (i + 1).toString(), `Result ke ${i + 1} (${v.size})`]
      })
      await conn.textList(m.chat, `${caption}\n\nTerdapat *${result.details.length} Hasil* \nSilahkan pilih salah satu!`, result.details[0].rawLink, list, m)
    } else {
      await conn.sendFile(m.chat, result.link[0], "", caption, m)
    }
  } finally {
    await conn.loading(m, conn, true)
  }
}
handler.help = ["twitter"]
handler.tags = ["downloader"]
handler.command = /^(twitter(mp4|dl|-download)?|tw|x(mp4|dl)?)$/i
handler.limit = true
export default handler
