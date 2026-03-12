import { ephemeral } from "../../lib/func.js"
import uploadFile from "../../lib/uploadFile.js"
import { fetchData } from "../../lib/func.js"

const handler = async (m, { conn, usedPrefix, command, text }) => {
  try {
    let q = m.quoted ? m.quoted : m
    let mime = (q.msg || q).mimetype || ""
    if (!mime) return m.reply(`Balas Docx Dengan Command ${usedPrefix + command}`)
    if (!/officedocument/i.test(mime)) return m.reply("Hanya Support Docx!")
    await conn.loading(m, conn)
    const file = await q.download()
    const fileUrl = await uploadFile(file)

    const { data } = await fetchData(global.API("ryhar", "/tools/docx-to-pdf", { url: fileUrl }, "apikey"))
    const resultBuffer = await conn.getFile(data.download_url)

    await conn.sendMessage(m.chat, { document: resultBuffer.data, fileName: "docx2pdf.pdf", mimetype: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }, { quoted: m, ephemeralExpiration: ephemeral(conn, m) })
  } finally {
    await conn.loading(m, conn, true)
  }
}
handler.help = ["docx2pdf"]
handler.tags = ["tool"]
handler.command = /^(docx|word)(2|to)pdf)$/i
handler.limit = true
handler.onlyprem = true
export default handler
