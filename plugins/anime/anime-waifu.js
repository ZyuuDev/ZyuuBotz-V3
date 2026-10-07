import fs from "fs"

let handler = async (m, { conn }) => {
  try {
    await conn.loading(m, conn)
    const data = JSON.parse(fs.readFileSync("./json/hwaifu.json", "utf-8"))
    const randomUrl = data[Math.floor(Math.random() * data.length)]
    await conn.sendFile(m.chat, randomUrl, "waifu.jpeg", "Waifunya Kak...", m, false)
  } catch (e) {
    throw e
  } finally {
    await conn.loading(m, conn, true)
  }
}
handler.help = ["waifu"]
handler.tags = ["anime"]
handler.command = /^(waifu)$/i
handler.limit = true
export default handler