let handler = async (m, { conn, command, usedPrefix, text }) => {
  const chat = global.db.data.chats[m.chat]
  const args = (text || "").trim().split(/\s+/)
  const sub = (args[0] || "").toLowerCase()
  const sisaText = args.slice(1).join(" ")
  const prefix = usedPrefix + command

  switch (sub) {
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
      if (text && text.trim()) {
        if (!chat.antiCustomText) return m.reply(`Silahkan hidupkan dulu *anticustomtext* dengan command *${usedPrefix}enable anticustomtext*`)
        const kata = text.trim()
        if (chat.customText.includes(kata)) return m.reply(`Kata ${kata} sudah ada di daftar kata yang dilarang!`)
        chat.customText.push(kata)
        m.reply(`Berhasil menambahkan kata ${kata}`)
        return
      }

      const lists = [
        [`${prefix} del`, "1", "🗑️ Hapus Kata\nHapus kata dari daftar larangan"],
        [`${prefix} list`, "2", "📋 Daftar Kata\nLihat semua kata yang dilarang"],
      ]
      await conn.textList(m.chat, `*📝 CUSTOM TEXT*\n\n_Kelola kata yang dilarang di grup ini_\n\n*Cara menambah kata:*\n> ${prefix} <kata>\n\n_Contoh: ${prefix} keren_\n\n_Pilih menu di bawah:_`, false, lists, m)
    }
  }
}

handler.help = ["customtext"]
handler.tags = ["group"]
handler.command = /^customtext$/i
handler.group = true
handler.admin = true

export default handler
