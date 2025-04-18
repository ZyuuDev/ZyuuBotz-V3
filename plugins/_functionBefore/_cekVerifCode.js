export async function before(m) {
    if (!this.verif) this.verif = {}
    if (!(m.sender in this.verif) || m.fromMe) return

    const user = global.db.data.users
    const bot = global.db.data.bots.users

    if (this.verif[m.sender].codeEmail && m.text === this.verif[m.sender].codeEmail) {
        conn.readAndComposing(m)

        if (Date.now() - this.verif[m.sender].lastCode > 180000) {
            return m.reply("Kode verifikasi telah Expired!")
        }

        if (this.verif[m.sender].login) {
            const dataUser = Object.keys(user).find(v => user[v].email === this.verif[m.sender].login)
            const dataBot = Object.keys(bot).find(v => bot[v].email === this.verif[m.sender].login)

            if (dataUser) {
                user[m.sender] = user[dataUser]
                delete user[dataUser]
            } else if (dataBot) {
                user[m.sender] = bot[dataBot]
                delete bot[dataBot]
            }
            m.reply("Login berhasil! Email terverifikasi dan akun berhasil dipindahkan.")
            delete this.verif[m.sender]
        } else {
            m.reply(`Email telah terverifikasi!\nLimit chat kamu telah menjadi 1000`)
            user[m.sender].commandLimit = 1000
        }
        delete this.verif[m.sender]
    }
}

