const handler = async (m, { conn, text, usedPrefix, command }) => {
  const q = m.quoted ? m.quoted : m
  const mime = (q.msg || q).mimetype || ''
  if (!text && !m.quoted) return m.reply(`Mana pesan yang akan dikirim? \n\nContoh:\n${usedPrefix + command} Hai!`)
  if (/image|audio|video/i.test(mime)) {
    const caption = text ? text : m.quoted ? m.quoted.text : ''
    await conn.sendFile(global.config.idch, await q.download(), caption, m)
  } else {
    await conn.reply(global.config.idch, m.quoted ? m.quoted.text : text, m)
  }
}
handler.help = ['upch']
handler.tags = ['owner']
handler.command = ['upch']
handler.owner = true
export default handler