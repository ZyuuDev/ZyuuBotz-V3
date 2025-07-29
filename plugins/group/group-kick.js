let handler = async (m, { conn, usedPrefix, command, text, senderKey }) => {
    let target = m.mentionedJid[0] ? m.mentionedJid[0] : m.quoted ? m.quoted.sender : text ? text.replace(/[^0-9]/g, '') + '@s.whatsapp.net' : false
    const data = (await conn.onWhatsApp(target) || {})[0] || {}
    if (!data.exists) return conn.reply(m.chat, 'Nomor tidak valid!', m)
    if (!target) return m.reply(`Reply atau tag orangnya! \n\nContoh : \n${usedPrefix + command} @${senderKey.split("@")[0]}`, false, { mentions: [senderKey] })
    if (target == senderKey) return m.reply("Tidak bisa kick diri sendiri!")
    if (target == conn.user.jid) return m.reply("Tidak bisa kick bot!")
    await conn.groupParticipantsUpdate(m.chat, [target], 'remove')
    await delay(2000)
    await m.reply(`Sukses mengeluarkan @${target.split("@")[0]} dari group!`, false, { mentions: [target] })
}
handler.help = ['kick']
handler.tags = ['group']
handler.command = /^(kick)$/i
handler.admin = true
handler.group = true
handler.botAdmin = true
export default handler

let delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))