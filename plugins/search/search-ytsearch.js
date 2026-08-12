import { fetchData, getAdReply } from "../../lib/func.js"

let handler = async (m, { conn, text, usedPrefix, command }) => {
  if (!text) return m.reply(`Masukan query! \n\nContoh: \n${usedPrefix + command} Alan walker faded`)
  try {
    await conn.loading(m, conn)
    const url = global.API("ryhar", "/internet/yt-search", { query: text }, "apikey")
    const { data: result } = await fetchData(url)
    if (!result || result.length === 0) throw new Error("Video tidak ditemukan")
    
    let list = result.map((v, i) => {
      return [`${usedPrefix}play ${v.title}`, (i + 1).toString(), `${v.title} \nDuration : ${v.duration} \nUploaded : ${v.uploaded}`]
    })
    const contextInfo = await getAdReply(conn, result[0].title, global.config.watermark, result[0].thumbnail.split("?")[0], null, null)
    await conn.textList(m.chat, `Terdapat *${result.length} Result* \nSilahkan pilih mana Video/Audio yang Kamu cari`, false, list, m, {
      ...contextInfo,
    })
  } finally {
    await conn.loading(m, conn, true)
  }
}
handler.help = ["ytsearch"]
handler.tags = ["search"]
handler.command = /^(yt(s|search)|youtubesearch)$/i
handler.limit = true
export default handler
