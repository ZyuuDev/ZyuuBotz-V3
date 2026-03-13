import { ephemeral, fetchData } from "../../lib/func.js"
import uploadFile from "../../lib/uploadFile.js"

const handler = async (m, { conn, usedPrefix, command, text }) => {
  try {
    let q = m.quoted ? m.quoted : m
    let mime = (q.msg || q).mimetype || ""
    if (!mime) return m.reply(`Balas PDF Dengan Command ${usedPrefix + command}`)
    if (!/pdf/i.test(mime)) return m.reply("Hanya Support PDF!")
    await conn.loading(m, conn)
    const file = await q.download()
    const fileUrl = await uploadFile(file)

    const { data } = await fetchData(global.API("ryhar", "/tools/pdf-to-docx", { url: fileUrl }, "apikey"))
    const resultBuffer = await conn.getFile(data.download_url)

    await conn.sendMessage(m.chat, { document: resultBuffer.data, fileName: "pdf2docx.docx", mimetype: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }, { quoted: m, ephemeralExpiration: ephemeral(conn, m) })
  } finally {
    await conn.loading(m, conn, true)
  }
}
handler.help = ["pdf2docx"]
handler.tags = ["tools"]
handler.command = /^(pdf(2|to)doc(x)?)$/i
handler.limit = true
handler.onlyprem = true
export default handler
