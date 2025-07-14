const handler = async (m, { conn, text, usedPrefix, command }) => {
  const q = m.quoted ? m.quoted : m
  const mime = (q.msg || q).mimetype || ''
  if (!text && !mime) return m.reply(`Mana pesan yang akan dikirim? \n\nContoh:\n${usedPrefix + command} Hai!`)
  await conn.copyNForward(global.config.idch, m)
  await m.reply('Pesan berhasil dikirim!')
}
handler.help = ['upch']
handler.tags = ['owner']
handler.command = ['upch']
handler.owner = true
export default handler