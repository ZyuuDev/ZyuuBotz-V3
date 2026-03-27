const handler = async (m, { conn, user, text, usedPrefix, command }) => {
  if (!text)
    return conn.textOptions(
      m.chat,
      `Button saat ini sedang *${user.button ? "Aktif" : "Nonaktifkan"}*\n\n`,
      "Silahkan Pilih Opsi Dibawah Ini!",
      false,
      [
        [`${usedPrefix + command} 1`, "On"],
        [`${usedPrefix + command} 0`, "Off"],
      ],
      m,
    )

  if (text == "1") {
    user.button = true
    m.reply("Button Diaktifkan")
  } else if (text == "0") {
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
