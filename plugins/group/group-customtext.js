let handler = async (m, { conn, command, usedPrefix, text }) => {
  const chat = global.db.data.chats[m.chat]
  const args = (text || "").trim().split(/\s+/)
  const sub = (args[0] || "").toLowerCase()
  const sisaText = args.slice(1).join(" ")
  const prefix = usedPrefix + command

  switch (sub) {
    case "add":
    case "set":
    case "tambah": {
      if (!chat.antiCustomText) return m.reply(`Silahkan hidupkan dulu *anticustomtext* dengan command *${usedPrefix}enable anticustomtext*`)
      if (!sisaText) return m.reply(`Masukan kata yang ingin dilarang! \n\nContoh: \n${prefix} add keren`)
      if (chat.customText.includes(sisaText)) return m.reply(`Kata ${sisaText} sudah ada di daftar kata yang dilarang!`)
      chat.customText.push(sisaText)
      m.reply(`Berhasil menambahkan kata ${sisaText}`)
      break
    }

    case "del":
    case "hapus":
    case "delete": {
      if (!sisaText) return m.reply(`Masukan kata yang ingin dihapus! \n\nContoh: \n${prefix} del keren`)
      if (!chat.customText.includes(sisaText)) return m.reply(`Kata ${sisaText} tidak ada di daftar kata yang dilarang!`)
      chat.customText = chat.customText.filter((v) => v !== sisaText)
      m.reply(`Berhasil menghapus kata ${sisaText}`)
      break
    }

    case "list":
    case "daftar": {
      const list = chat.customText.map((v, i) => `${i + 1}. ${v}`).join("\n")
      m.reply("Daftar kata yang dilarang di Group ini:\n" + (list || "_Kosong_"))
      break
    }

    default: {
      const capt = `*📝 CUSTOM TEXT*

_Kelola kata yang dilarang di grup ini_

*Subcommand :*
> *${prefix} add <kata>* — Tambah kata
> *${prefix} del <kata>* — Hapus kata
> *${prefix} list* — Lihat daftar kata

*Contoh :*
${prefix} add keren`
      m.reply(capt)
    }
  }
}

handler.help = ["customtext"]
handler.tags = ["group"]
handler.command = /^customtext$/i
handler.group = true
handler.admin = true

export default handler
