import { fetchData, toRupiah } from "../../lib/func.js"

const handler = async (m, { conn, text, usedPrefix, command }) => {
  if (!text) return m.reply(`Masukan query! \n\nContoh: \n${usedPrefix + command} mantra hujan`)
  try {
    await conn.loading(m, conn)
    const apiurl = global.API("ryhar", "/internet/yt-search", { query: text }, "apikey")
    const { data: searchResult } = await fetchData(apiurl)
    if (!searchResult || searchResult.length === 0) throw new Error("Video tidak ditemukan")
    let { title, uploaded, duration, views, url, thumbnail } = searchResult[0]
    thumbnail = thumbnail.split("?")[0]
    const caption = `
*Youtube Player*

*Title :* ${title.trim()}
*Published :* ${uploaded}
*Duration :* ${duration}
*Views :* ${toRupiah(parseInt(views))}

*Url :* ${url}
`.trim()
    const chat = await conn.adReply(m.chat, caption, title, "Youtube Player", thumbnail, text, m)
    const res = await fetchData(global.API("ryhar", "/downloader/youtube-audio", { url: url }, "apikey"))
    const result = res.data
    await conn.sendFile(m.chat, result.link, "", "", chat, false, { mimetype: "audio/mpeg" })
  } catch (e) {
    m.reply(`Tidak dapat menemukan query "${text}"`)
    console.error(e)
  } finally {
    await conn.loading(m, conn, true)
  }
}
handler.help = ["play2"]
handler.tags = ["sound"]
handler.command = /^play2$/i
handler.limit = true
export default handler
