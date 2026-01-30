import axios from "axios"
import { getAdReply } from "../../lib/func.js"
import { fetchData } from "../../lib/func.js"

const handler = async (m, { conn, text, usedPrefix, command }) => {
  if (!text) return m.reply(`Masukan judul lagu! \n\nContoh: \n${usedPrefix + command} The Weeknd - Blinding Lights`)
  try {
    await conn.loading(m, conn)
    switch (command) {
      case "lyric":
      case "lirik":
      case "lyrics": {
        const response = await fetchData(global.API("ryhar", "/internet/lyrics", { query: text }, "apikey"))
        const result = response.data
        if (result.length > 0) {
          const list = result.map((v, i) => {
            return [`${usedPrefix}lyrics-details ${v.link}`, (i + 1).toString(), `*${v.title}* \nArtis: ${v.artist}`]
          })
          const contextInfo = await getAdReply(conn, result[0].title, result[0].artist, result[0].image.replace("40x40bb", "500x500bb"), null, null)
          await conn.textList(m.chat, `Terdapat *${result.length} Result!*`, false, list, m, {
            ...contextInfo,
          })
        }
        break
      }
      case "lyrics-details": {
        const response = await fetchData(global.API("ryhar", "/internet/lyrics-detail", { url: text }, "apikey"))
        const result = response.data
        const caption = `
*Lyrics* :

${result.lyrics.map((v) => {
  return `*${/[Lyrics]/.test(v.section) ? "" : `${v.section}\n\n`}* ${v.lines.map((vv) => vv.trim()).join("\n")}`
})}
                `.trim()
        await conn.adReply(
          m.chat,
          caption,
          result.album.title,
          result.album.artist,
          result.album.cover,
          text
            .replace(/^\s*\*\*\s*/gm, "")
            .replace(/\n{3,}/g, "\n\n")
            .trim(),
          m,
        )
        break
      }
    }
  } finally {
    await conn.loading(m, conn, true)
  }
}
handler.help = ["lyrics"]
handler.tags = ["internet"]
handler.command = /^(lyrics(-details)?|lirik)$/i
handler.limit = true
export default handler
