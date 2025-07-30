export async function before(m, { senderKey }) {
    if (!this.verif) this.verif = {}
    if (!(senderKey in this.verif) || m.fromMe) return

    const user = global.db.data.users
    const bot = global.db.data.bots.users

    if (this.verif[senderKey].codeEmail && m.text === this.verif[senderKey].codeEmail) {
        conn.readAndComposing(m)

        if (Date.now() - this.verif[senderKey].lastCode > 180000) {
            return m.reply("Kode verifikasi telah Expired!")
        }

        if (this.verif[senderKey].login) {
            const dataUser = Object.keys(user).find(v => user[v].email === this.verif[senderKey].login)
            const dataBot = Object.keys(bot).find(v => bot[v].email === this.verif[senderKey].login)

            if (dataUser) {
                user[senderKey] = { ...user[dataUser], verif: true }
                delete user[dataUser]
            } else if (dataBot) {
                user[senderKey] = { ...bot[dataBot], verif: true }
                delete bot[dataBot]
            }
            m.reply("Login berhasil! Email terverifikasi dan akun berhasil dipindahkan.")
            delete this.verif[senderKey]
        } else {
            m.reply(`Email telah terverifikasi!\nLimit chat kamu telah menjadi 1000`)
            user[senderKey].verif = true
            user[senderKey].email = this.verif[senderKey].email
            user[senderKey].commandLimit = 1000
        }
        delete this.verif[senderKey]
    }
}

