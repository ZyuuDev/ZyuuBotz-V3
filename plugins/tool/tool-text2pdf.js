import { ephemeral, fetchData } from "../../lib/func.js"

const handler = async (m, { conn, usedPrefix, command, text }) => {
  try {
    if (!text) return m.reply(`Masukan text yang ingin diubah menjadi pdf! \n\nContoh: \n${usedPrefix + command} hello world`)
    await conn.loading(m, conn)
    const resultBuffer = await fetchData(global.API("ryhar", "/tools/text-to-pdf"), { text }, "POST")
    await conn.sendMessage(m.chat, { document: resultBuffer, fileName: "txt2pdf.pdf", mimetype: "application/pdf" }, { quoted: m, ephemeralExpiration: ephemeral(conn, m) })
  } finally {
    await conn.loading(m, conn, true)
  }
}
handler.help = ["text2pdf"]
handler.tags = ["tools"]
handler.command = /^(text2pdf|txt2pdf|texttopdf|txttopdf)$/i
handler.limit = true
handler.onlyprem = true
export default handler
