let handler = async (m, { senderKey, usedPrefix, command, text }) => {
    let who = m.mentionedJid[0] ? m.mentionedJid[0] : m.quoted ? m.quoted.sender : text ? text.replace(/[^0-9]/g, '') + '@s.whatsapp.net' : false
    if (!who) return m.reply(`Reply atau tag orangnya! \n\nContoh : \n${usedPrefix + command} @${senderKey.split('@')[0]}`, false, { mentions : [senderKey] })

    let user = global.db.data.users

    if (/batal/i.test(text)) {
        who = user[senderKey].tembak
        if (user[who].tembak == senderKey) {
            user[who].tembak = ""
            user[who].ditembak = false
            user[senderKey].tembak = ""
            user[senderKey].ditembak = false
            m.reply(`✔️ Berhasil membatalkan menembak orang ini!`)
        } else {
            m.reply(`✔️ Berhasil membatalkan menembak orang ini!`)
        }
        return
    }

    if (typeof user[who] == "undefined") return m.reply("Orang ini tidak ada di database")
    if (user[who].pacar == senderKey) return m.reply("Orang ini sudah menjadi pacar kamu")
    if (user[who].pacar != "") return m.reply("Orang ini sudah memiliki pacar")
    if (user[who].tembak == senderKey) return m.reply("Kamu sudah menembak orang ini, silahkan tunggu jawaban darinya!")
    if (user[who].tembak != "") return m.reply(`Orang ini sudah di tembak!`, false, { mentions: [user[who].tembak] })
    if (user[senderKey].pacar != "") return m.reply("Kamu sudah memiliki pacar! jangan selingkuh!")
    if (user[senderKey].tembak != "") return m.reply(`Kamu sudah menembak @${user[senderKey].tembak.split("@")[0]}, jangan menembak orang lain dulu!`, false, { mentions: [user[senderKey].tembak] })
    if (who == senderKey) return m.reply("Tidak bisa menembak diri sendiri")

    user[who].tembak = senderKey
    user[who].ditembak = true
    user[senderKey].tembak = who
    user[senderKey].ditembak = false

    await m.reply(`Kamu sudah menembak @${who.split("@")[0]} untuk menjadi pacar kamu! Silahkan tunggu jawaban darinya... \n\nKetik: \n${usedPrefix}terima - Untuk menerima \n${usedPrefix}tolak - Untuk menolak\n\n_Untuk membatalkan menembak orang ini ketik: *${usedPrefix + command} batal*_`, false, { mentions: [who] })
}
handler.help = ["tembak"]
handler.tags = ["fun"]
handler.command = /^(tembak)$/i
handler.group = true
export default handler