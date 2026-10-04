let handler = async (m, { conn, senderKey, text, usedPrefix }) => {
  const users = global.db.data.users || {}
  const user = users[senderKey]
  if (!global.db.data.bots) global.db.data.bots = {}
  if (!global.db.data.bots.users) global.db.data.bots.users = {}
  const botUsers = global.db.data.bots.users
  const prefix = usedPrefix || "."

  if (!user) return m.reply("Akun kamu tidak ditemukan.")

  if (/iya/i.test(text)) {
    if (!user.email || !user.verif) {
      return m.reply("Email kamu belum terverifikasi, tidak dapat melakukan logout.")
    }
    const emailKey = user.email.toLowerCase()
    botUsers[emailKey] = { ...user, verif: true }
    delete users[senderKey]
    return m.reply("Berhasil logout dari akun.")
  }

  if (/tidak/i.test(text)) {
    return m.reply("Proses logout dibatalkan.")
  }

  if (!user.email || !user.verif) {
    return m.reply("Email kamu belum terverifikasi, tidak dapat melakukan logout.")
  }

  await conn.textList(
    m.chat,
    "Apakah Anda yakin ingin logout?",
    false,
    [
      [`${prefix}logout iya`, "1", "Ya\nLogout dari akun"],
      [`${prefix}logout tidak`, "2", "Tidak\nBatalkan logout"],
    ],
    m,
  )
}

handler.help = ["logout"]
handler.tags = ["xp"]
handler.command = /^(logout)$/i

export default handler
