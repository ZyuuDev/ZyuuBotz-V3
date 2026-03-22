const TIME_REGEX = /^(0[0-9]|1[0-9]|2[0-3]):[0-5][0-9]$/

let handler = async (m, { conn, usedPrefix, command, text }) => {
  const args = (text || "").trim().split(/\s+/)
  const sub = (args[0] || "").toLowerCase()
  const timeArg = args.slice(1).join(" ")
  const prefix = usedPrefix + command
  const chat = global.db.data.chats[m.chat]

  switch (sub) {
    case "close":
    case "tutup": {
      if (!timeArg) return m.reply(`Masukkan Waktu (Format 24 Jam)!\n\nContoh:\n${prefix} close 23:00`)
      if (/^(reset|delete)$/i.test(timeArg)) {
        chat.closetime = ""
        return m.reply(`Berhasil Menghapus Waktu Tutup Grup!`)
      }
      if (!TIME_REGEX.test(timeArg)) return m.reply(`Format Waktu Salah!\n\nContoh:\n${prefix} close 23:00`)
      if (chat.opentime === timeArg) return m.reply("Waktu buka dan tutup grup tidak boleh sama")
      chat.closetime = timeArg
      return m.reply(`Berhasil Mengatur Waktu Tutup Grup!\n\nWaktu Tutup Grup: ${timeArg}\n\n_Untuk menghapus ketik_ *${prefix} close reset*`)
    }

    case "open":
    case "buka": {
      if (!timeArg) return m.reply(`Masukkan Waktu (Format 24 Jam)!\n\nContoh:\n${prefix} open 06:00`)
      if (/^(reset|delete)$/i.test(timeArg)) {
        chat.opentime = ""
        return m.reply(`Berhasil Menghapus Waktu Buka Grup!`)
      }
      if (!TIME_REGEX.test(timeArg)) return m.reply(`Format Waktu Salah!\n\nContoh:\n${prefix} open 06:00`)
      if (chat.closetime === timeArg) return m.reply("Waktu buka dan tutup grup tidak boleh sama")
      chat.opentime = timeArg
      return m.reply(`Berhasil Mengatur Waktu Buka Grup!\n\nWaktu Buka Grup: ${timeArg}\n\n_Untuk menghapus ketik_ *${prefix} open reset*`)
    }

    default: {
      const capt = `*⏰ SET TIME*

_Atur waktu buka dan tutup grup otomatis_

*Subcommand :*
> *${prefix} open <HH:mm>* — Set waktu buka
> *${prefix} close <HH:mm>* — Set waktu tutup
> *${prefix} open reset* — Hapus waktu buka
> *${prefix} close reset* — Hapus waktu tutup

*Contoh :*
${prefix} open 06:00
${prefix} close 23:00`
      m.reply(capt)
    }
  }
}

handler.help = ["settime"]
handler.tags = ["group"]
handler.command = /^settime$/i
handler.admin = true
handler.group = true
handler.botAdmin = true

export default handler
