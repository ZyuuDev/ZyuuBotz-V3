import { fetchData } from "../../lib/func.js"

const handler = async (m, { conn, text, usedPrefix, command }) => {
  try {
    const qr = m.quoted && !text ? m.quoted.text : text ? text : false
    if (!qr) return m.reply("Masukan Teks Untuk Di Jadikan QRCode!\n\nContoh :\n" + usedPrefix + command + " Hello World")
    await conn.loading(m, conn)
    const result = await fetchData(global.API("ryhar", "/tools/text-to-qr"), { text: qr }, "POST")
    await conn.sendFile(m.chat, result, "qrcode.png", "¯\\_(ツ)_/¯", m)
  } finally {
    await conn.loading(m, conn, true)
  }
}
handler.help = ["text2qr"]
handler.tags = ["tools"]
handler.command = /^text(2|to)qr$/i

export default handler
