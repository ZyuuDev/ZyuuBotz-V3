import { fetchData, toRupiah, getAdReply } from "../../lib/func.js"

let handler = async (m, { conn, text, usedPrefix, command }) => {
  if (!text) return m.reply(`Masukan query! \n\nContoh: \n${usedPrefix + command} mantra hujan`)
  try {
    await conn.loading(m, conn)
    const apiurl = global.API("ryhar", "/internet/yt-search", { query: text }, "apikey")
    const { data: result } = await fetchData(apiurl)
    if (!result || result.length === 0) throw new Error("Video tidak ditemukan")
    let { title, uploaded, duration, views, url, thumbnail } = result[0]
    thumbnail = thumbnail.split("?")[0]
    let caption = `
*Youtube Player*

*Title :* ${title.trim()}
*Published :* ${uploaded}
*Duration :* ${duration}
*Views :* ${toRupiah(parseInt(views))}

*Url :* ${url}
`.trim()
    const contextInfo = await getAdReply(conn, title.trim(), global.config.watermark, thumbnail, null, null)
    await conn.textList(
      m.chat,
      caption,
      false,
      [
        [`${usedPrefix}ytmp3 ${url}`, "1", "Audio\nDownload sebagai audio"],
        [`${usedPrefix}ytmp4 ${url}`, "2", "Video\nDownload sebagai video"],
      ],
      m,
      {
        ...contextInfo,
      },
    )
  } catch (e) {
    m.reply(`Tidak dapat menemukan query "${text}"`)
    console.error(e)
  } finally {
    await conn.loading(m, conn, true)
  }
}
handler.help = ["play"]
handler.tags = ["sound"]
handler.command = /^play$/i
handler.limit = true
export default handler
