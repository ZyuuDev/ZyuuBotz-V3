import fetch from "node-fetch"
import { ephemeral } from "../../lib/func.js"

const handler = async (m, { conn, usedPrefix, command, text }) => {
  try {
    if (!text) return m.reply(`Masukan text yang ingin diubah menjadi pdf! \n\nContoh: \n${usedPrefix + command} hello world`)
    await conn.loading(m, conn)
    const apiKey = global.config.APIKeys[global.config.APIs["ryhar"]]
    const result = await fetch(global.API("ryhar", "/tools/text-to-pdf"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-apikey": apiKey,
      },
      body: JSON.stringify({ text }),
    })
    const resultBuffer = await conn.getFile(result)
    await conn.sendMessage(m.chat, { document: resultBuffer.data, fileName: "txt2pdf.pdf", mimetype: "application/pdf" }, { quoted: m, ephemeralExpiration: ephemeral(conn, m) })
  } finally {
    await conn.loading(m, conn, true)
  }
}
handler.help = ["text2pdf"]
handler.tags = ["tool"]
handler.command = /^(text2pdf|txt2pdf|texttopdf|txttopdf)$/i
handler.limit = true
handler.onlyprem = true
export default handler
