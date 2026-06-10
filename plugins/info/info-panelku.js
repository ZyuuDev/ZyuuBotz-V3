import { msToDuration } from "../../lib/func.js"

let handler = async (m, { conn, senderKey }) => {
  const bot = global.db.data.bots
  const panelku = (bot.panel || []).filter((v) => v.owner == senderKey)

  if (panelku.length === 0) {
    return m.reply("Anda belum memiliki account panel.")
  }

  const totalServers = panelku.reduce((sum, acc) => sum + (acc.servers || []).length, 0)

  const caption = `
Jumlah Account Panel : ${panelku.length}
Jumlah Server : ${totalServers}

${panelku
  .map((acc, i) => {
    const serverList = (acc.servers || [])
      .map((s, j) => {
        return `  ${j + 1}. ${s.serverName}\n     Expired : ${msToDuration(s.expired - Date.now())}`
      })
      .join("\n")

    return `
*${i + 1}.* Akun: ${acc.username}

*Password :* ${acc.password}
*Server :*
${serverList}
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
handler.disabled = !global.features.panel

export default handler
