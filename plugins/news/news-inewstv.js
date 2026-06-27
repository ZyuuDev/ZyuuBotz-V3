import { fetchData } from "../../lib/func.js"

let handler = async (m, { conn }) => {
  try {
    await conn.loading(m, conn)
    let url = global.API("ryhar", "/news/inews", {}, "apikey")
    let json = await fetchData(url)
    if (!json.success) return m.reply(json.message || "Error")

    let res = json.data.slice(0, 10)
    let caption = res.map((v) => `*${(v.berita || "").replace(/\n\s*\n/g, "\n").trim()}*\n_silahkan baca di ${v.berita_url}_`).join("\n\n")
    m.reply(caption)
    // conn.adReply(m.chat, caption, (res[0].berita || "").replace(/\n\s*\n/g, " ").trim(), "iNews", "", res[0].berita_url, m)
  } finally {
    await conn.loading(m, conn, true)
  }
}
handler.help = ["inewstv"]
handler.tags = ["news"]
handler.command = /inewstv/i
export default handler
