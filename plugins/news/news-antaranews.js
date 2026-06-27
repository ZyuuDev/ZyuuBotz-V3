import { fetchData } from "../../lib/func.js"

let handler = async (m, { conn }) => {
  let url = global.API("ryhar", "/news/antaranews", {}, "apikey")
  let json = await fetchData(url)
  if (!json.success) return m.reply(json.message || "Error")

  let res = json.data.slice(0, 10)
  let caption = res.map((v) => `*${(v.berita || "").trim()}*\n_silahkan baca di ${v.berita_url}_`).join("\n\n")
  let thumb = res[0].berita_thumb || ""
  conn.adReply(m.chat, caption, res[0].berita, "Antara News", thumb, res[0].berita_url, m)
}
handler.help = ["antaranews"]
handler.tags = ["news"]
handler.command = /antaranews/i
export default handler
