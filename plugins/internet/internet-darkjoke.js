import { pinterest } from "../../lib/scrape.js"

let handler = async (m, { conn }) => {
  try {
    await conn.loading(m, conn)
    let res = await pinterest("dark joke indonesia")
    if (!res || !res.length) return m.reply("Tidak dapat menemukan dark joke.")
    let img = res.getRandom()
    conn.sendFile(m.chat, img.imageURL, "darkjoke.jpg", null, m)
  } catch (e) {
    throw e
  } finally {
    await conn.loading(m, conn, true)
  }
}
handler.help = ["darkjoke"]
handler.tags = ["internet"]
handler.command = /^(darkjoke|darkjokes)$/i
handler.limit = true
export default handler