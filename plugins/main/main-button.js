const handler = async (m, { conn, user, text, usedPrefix, command }) => {
  if (!text)
    return conn.textList(
      m.chat,
      `Button saat ini sedang *${user.button ? "Aktif" : "Nonaktif"}*\n\n` + "Silahkan Pilih Opsi Dibawah Ini!",
      false,
      [
        [`${usedPrefix + command} 1`, "1", "On\nAktifkan button"],
        [`${usedPrefix + command} 0`, "2", "Off\nNonaktifkan button"],
      ],
      m,
    )

  if (text == "1") {
    if (user.button) return m.reply("Button Sudah Aktif")
    user.button = true
    m.reply("Button Diaktifkan")
  } else if (text == "0") {
    if (!user.button) return m.reply("Button Sudah Nonaktif")
    user.button = false
    m.reply("Button Dinonaktifkan")
  } else {
    m.reply("Pilihan Tidak Valid")
  }
}
handler.help = ["button"]
handler.tags = ["main"]
handler.command = /^button$/i

export default handler
