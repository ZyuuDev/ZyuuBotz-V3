import { delay } from "../../lib/func.js"

export async function before(m, { senderKey, conn, setting }) {
  if (m.isGroup || m.fromMe) return
  if (!/lid|@s.whatsapp.net/.test(senderKey)) return
  if (!conn.verif || !(senderKey in conn.verif)) return

  const inputCode = (m.text || "").trim()
  const verifData = conn.verif[senderKey]
  if (!verifData?.codeEmail || inputCode !== verifData.codeEmail) return

  await conn.readAndComposing(m)
  if (setting.delay > 0) await delay(setting.delay)

  if (Date.now() - verifData.lastCode > 180000) {
    delete conn.verif[senderKey]
    return m.reply("Kode verifikasi telah kedaluwarsa. Silakan minta kode baru.")
  }

  const users = global.db.data.users || {}
  const botUsers = global.db.data.bots?.users || {}

  if (verifData.login) {
    const targetEmail = verifData.login.toLowerCase()
    const dataUser = Object.keys(users).find((v) => users[v]?.email?.toLowerCase() === targetEmail)
    const dataBot = Object.keys(botUsers).find((v) => botUsers[v]?.email?.toLowerCase() === targetEmail)

    if (dataUser) {
      users[senderKey] = { ...users[dataUser], verif: true }
      delete users[dataUser]
      m.reply("Login berhasil. Akun Anda berhasil dipindahkan ke nomor ini.")
    } else if (dataBot) {
      users[senderKey] = { ...botUsers[dataBot], verif: true }
      delete botUsers[dataBot]
      m.reply("Login berhasil. Akun Anda berhasil dipulihkan ke nomor ini.")
    } else {
      m.reply("Data akun dengan email tersebut tidak ditemukan.")
    }
  } else {
    users[senderKey].verif = true
    users[senderKey].email = verifData.email
    m.reply(`Email berhasil diverifikasi.\n\nEmail: ${verifData.email}`)
  }

  delete conn.verif[senderKey]
}
