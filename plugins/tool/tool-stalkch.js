const handler = async (m, { conn, text, usedPrefix, command }) => {
  if (!text) return m.reply(`Masukan link channel! \n\nContoh: \n${usedPrefix + command} https://whatsapp.com/channel/...`)
  if (!text.includes('https://whatsapp.com/channel/')) return m.reply(`Link channel salah! \n\nContoh: \n${usedPrefix + command} https://whatsapp.com/channel/...`)

  try {
    const channelCode = text.split('https://whatsapp.com/channel/')[1]
    const res = await conn.newsletterMetadata("invite", channelCode)
    console.log(res)
    if (!res?.id) return conn.reply(m.chat, '❌ Gagal mengambil info channel.', m)

    const verified = res.verification === 'VERIFIED' ? '✅ Ya' : '❌ Tidak'
    const status = res.state === 'ACTIVE' ? '🟢 Aktif' : '🔴 Tidak aktif'

    const teks = `
*Nama Channel:* ${res.name}
*ID Channel:* ${res.id}
*Followers:* ${res.subscribers?.toLocaleString('id-ID') || 0}
*Verified:* ${verified}
*Status:* ${status}
*Link:* https://chat.whatsapp.com/${channelCode}
`.trim()
    await conn.reply(m.chat, teks, m)
  } catch (err) {
    console.error(err)
    await conn.reply(m.chat, '❌ Gagal mengambil info channel.', m)
  }
}

handler.help = ['stalkch']
handler.tags = ['tools']
handler.command = /^stalk(ch|channel)$/i

export default handler