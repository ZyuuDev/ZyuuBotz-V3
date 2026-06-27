import { fetchData } from "../../lib/func.js"

let handler = async (m, { conn }) => {
  try {
    await conn.loading(m, conn)
    let url = global.API("ryhar", "/news/cnbc", {}, "apikey")
    let json = await fetchData(url)
    if (!json.success) return m.reply(json.message || "Error")

    let res = json.data.slice(0, 10)
    let caption = res.map((v) => `*${(v.berita || "").replace(/\n\s*\n/g, "\n").trim()}*\n_silahkan baca di ${v.berita_url}_`).join("\n\n")
    let thumb = res[0].berita_thumb || ""
    await conn.adReply(m.chat, caption, (res[0].berita || "").replace(/\n\s*\n/g, " ").trim(), "CNBC News", thumb, res[0].berita_url, m)
  } finally {
    await conn.loading(m, conn, true)
  }
}
handler.help = ["cnbc"]
handler.tags = ["news"]
handler.command = /cnbc/i
export default handler
