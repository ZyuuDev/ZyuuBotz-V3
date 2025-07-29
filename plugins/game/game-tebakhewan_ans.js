import similarity from 'similarity'
const threshold = 0.72
export async function before(m, { conn, senderKey }) {
    let id = m.chat
    if (m.fromMe) return
    if (!m.quoted || !m.quoted.fromMe || !m.text || !/Ketik.*hwan|ᴋᴇᴛɪᴋ.*ʜᴡᴀɴ/i.test(m.quoted.text) || /.*hwan|.*ʜᴡᴀɴ/i.test(m.text))
        return !0
    this.tebakhewan = this.tebakhewan ? this.tebakhewan : {}
    let setting = global.db.data.settings[conn.user.jid]
    if (setting.composing)
        await this.sendPresenceUpdate('composing', m.chat)
    if (setting.autoread)
        await this.readMessages([m.key])
    if (!(id in this.tebakhewan))
        return m.reply('Soal itu telah berakhir')
    if (m.quoted.id == this.tebakhewan[id][0].id) {
        let isSurrender = /^((me)?nyerah|surr?ender)$/i.test(m.text)
        if (isSurrender) {
            clearTimeout(this.tebakhewan[id][4])
            delete this.tebakhewan[id]
            return m.reply('*Yah Menyerah :( !*')
        }
        let json = JSON.parse(JSON.stringify(this.tebakhewan[id][1]))
        if (m.text.toLowerCase() == json.nama.toLowerCase().trim()) {
            global.db.data.users[senderKey].exp += this.tebakhewan[id][2]
            m.reply(`*Benar!*\n+${this.tebakhewan[id][2]} XP`)
            clearTimeout(this.tebakhewan[id][4])
            delete this.tebakhewan[id]
        } else if (similarity(m.text.toLowerCase(), json.nama.toLowerCase().trim()) >= threshold) {
            m.reply(`*Dikit Lagi!*`)
        } else if (--this.tebakhewan[id][3] == 0) {
            clearTimeout(this.tebakhewan[id][4])
            delete this.tebakhewan[id]
            conn.reply(m.chat, `*Kesempatan habis!*\nJawaban: *${json.nama}*`, m)
        } else m.reply(`*Jawaban Salah!*\nMasih ada ${this.tebakhewan[id][3]} kesempatan`)
    }
    return !0
}
export const exp = 0
