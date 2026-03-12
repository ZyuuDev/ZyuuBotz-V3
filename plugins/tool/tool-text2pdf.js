import fetch from "node-fetch"

const handler = async (m, { conn, usedPrefix, command, text }) => {
  try {
    if (!text) return m.reply(`Masukan text yang ingin diubah menjadi pdf! \n\nContoh: \n${usedPrefix + command} hello world`)
    const apiKey = global.config.APIKeys[global.config.APIs["ryhar"]]
    const result = await fetch(global.API("ryhar", "/tools/text-to-pdf"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-apikey": apiKey,
      },
      body: JSON.stringify({ text }),
    })
    await conn.sendFile(m.chat, result, null, "Ini Dia Kak", m)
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
