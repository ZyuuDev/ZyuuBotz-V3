import { fetchData } from "../../lib/func.js"
import uploadFile from "../../lib/uploadFile.js"

const handler = async (m, { conn, usedPrefix, command }) => {
  try {
    const q = m.quoted ? m.quoted : m
    const mime = (q.msg || q).mimetype || ""

    if (!mime) return m.reply(`Balas Gambar/Sticker Dengan Command ${usedPrefix + command}`)
    if (!/image\/(jpe?g|png)|opus|webp/i.test(mime)) return m.reply("Hanya Support Image Dan Sticker!")
    if (q.isAnimated) return m.reply("Not Supported!")

    await conn.loading(m, conn)
    const media = await q.download()
    const url = await uploadFile(media)

    const { data } = await fetchData(global.API("ryhar", "/tools/qr-to-text", { url }, "apikey"))

    if (!data) return m.reply("Gagal Mengubah QR Code Menjadi Text!")

    m.reply(`Hasil QR Code:\n\n${data}`)
  } finally {
    await conn.loading(m, conn, true)
  }
}
handler.help = ["qr2text"]
handler.tags = ["tools"]
handler.command = /^qr(2|to)text$/i

export default handler
