import similarity from 'similarity'
const threshold = 0.72
export async function before(m, { conn, senderKey }) {
    let id = m.chat
    if (m.fromMe) return
    if (!m.quoted || !m.quoted.fromMe || !m.text || !/Ketik.*hnime|ᴋᴇᴛɪᴋ.*ʜɴɪᴍᴇ/i.test(m.quoted.text) || /.*hnime|.*ʜɴɪᴍᴇ/i.test(m.text))
        return !0
    this.tebakanime = this.tebakanime ? this.tebakanime : {}
    let setting = global.db.data.settings[conn.user.jid]
    if (setting.composing)
        await this.sendPresenceUpdate('composing', m.chat)
    if (setting.autoread)
        await this.readMessages([m.key])
    if (!(id in this.tebakanime))
        return m.reply('Soal itu telah berakhir')
    if (m.quoted.id == this.tebakanime[id][0].id) {
        let isSurrender = /^((me)?nyerah|surr?ender)$/i.test(m.text)
        if (isSurrender) {
            clearTimeout(this.tebakanime[id][4])
            delete this.tebakanime[id]
            return m.reply('*Yah Menyerah :( !*')
        }
        let json = JSON.parse(JSON.stringify(this.tebakanime[id][1]))
        if (m.text.toLowerCase() == json.jawaban.toLowerCase().trim()) {
            global.db.data.users[senderKey].exp += this.tebakanime[id][2]
            m.reply(`*Benar!*\n+${this.tebakanime[id][2]} XP`)
            clearTimeout(this.tebakanime[id][4])
            delete this.tebakanime[id]
        } else if (similarity(m.text.toLowerCase(), json.jawaban.toLowerCase().trim()) >= threshold) {
            m.reply(`*Dikit Lagi!*`)
        } else if (--this.tebakanime[id][3] == 0) {
            clearTimeout(this.tebakanime[id][4])
            delete this.tebakanime[id]
            conn.reply(m.chat, `*Kesempatan habis!*\nJawaban: *${json.jawaban}*`, m)
        } else m.reply(`*Jawaban Salah!*\nMasih ada ${this.tebakanime[id][3]} kesempatan`)
    }
    return !0
}
export const exp = 0
