let handler = async (m, { conn }) => {
  m.reply("Silahkan kunjungi website https://ryhar-panel.my.id untuk membeli panel")
}

handler.help = ["panel"]
handler.tags = ["topup"]
handler.command = /^(panel)$/i

export default handler
