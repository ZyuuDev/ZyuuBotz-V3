import { msToDuration } from "../../lib/func.js"

let handler = async (m, { conn, senderKey }) => {
  const bot = global.db.data.bots
  const panelku = bot.panel.filter((v) => v.owner == senderKey)

  if (panelku.length === 0) {
    return m.reply("Anda belum memiliki account panel.")
  }

  const caption = `
Jumlah Account Panel : ${panelku.length}

${panelku
  .map((v, i) => {
    return `
*${i + 1}.* ${v.serverName}

*Username :* ${v.username}
*Password :* ${v.password}
*Expired :* ${msToDuration(v.expired - Date.now())}
`.trim()
  })
  .join("\n\n")}

Link Panel : 
${process.env.PANEL_API_URL}
`.trim()

  if (m.isGroup) {
    await m.reply("✅ Berhasil mengirim info panel ke Private Chat!")
    return await conn.reply(senderKey, caption, m)
  }

  return await conn.reply(m.chat, caption, m)
}

handler.help = ["panelku"]
handler.tags = ["info"]
handler.command = /^(panelku)$/i

export default handler
