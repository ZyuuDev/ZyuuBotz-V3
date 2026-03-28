let handler = async (m, { conn, senderKey, text, usedPrefix, command }) => {
  const sticker = global.db.data.users[senderKey].sticker
  const args = (text || "").trim().split(/\s+/)
  const sub = (args[0] || "").toLowerCase()
  const sisaText = args.slice(1).join(" ")
  const prefix = usedPrefix + command

  switch (sub) {
    case "del":
    case "hapus":
    case "delete": {
      let hash = sisaText
      if (m.quoted && m.quoted.fileSha256) hash = m.quoted.fileSha256.toString("hex")
      if (!hash) return m.reply(`Reply sticker yang memiliki hash!`)
      if (sticker[hash] && sticker[hash].locked) return m.reply("Kamu tidak memiliki izin untuk menghapus perintah stiker ini")
      delete sticker[hash]
      m.reply(`Berhasil!`)
      break
    }

    case "list":
    case "daftar": {
      const entries = Object.entries(sticker)
      if (entries.length === 0) return m.reply("Belum ada sticker command yang didaftarkan.")
      conn.reply(
        m.chat,
        `*DAFTAR HASH*\n\`\`\`\n${entries.map(([key, value], index) => `${index + 1}. ${value.locked ? `(Terkunci) ${key}` : key} : ${value.text}`).join("\n")}\n\`\`\``.trim(),
        m,
        {
          mentions: Object.values(sticker)
            .map((x) => x.mentionedJid)
            .reduce((a, b) => [...a, ...b], []),
        },
        { smlcap: true, except: Object.keys(sticker) },
      )
      break
    }

    default: {
      if (text && text.trim()) {
        if (!m.quoted) return m.reply(`Balas stiker dengan perintah *${prefix} <teks>*`)
        if (!m.quoted.fileSha256) return m.reply("SHA256 Hash Missing")
        const cmdText = text.trim()
        const hash = m.quoted.fileSha256.toString("base64")
        if (sticker[hash] && sticker[hash].locked) return m.reply("Kamu tidak memiliki izin untuk mengubah perintah stiker ini")
        sticker[hash] = { text: cmdText, mentionedJid: m.mentionedJid, creator: senderKey, at: +new Date(), locked: false }
        m.reply(`Berhasil!`)
        return
      }

      const lists = [
        [`${prefix} del`, "1", "🗑️ Hapus Command\nHapus command sticker (reply sticker)"],
        [`${prefix} list`, "2", "📋 Daftar Command\nLihat semua sticker command"],
      ]
      await conn.textList(m.chat, `*🎨 STICKER CMD*\n\n_Kelola sticker command_\n\n*Cara set command:*\n> Reply stiker dengan *${prefix} <teks>*\n\n_Contoh: ${prefix} tes_\n\n_Pilih menu di bawah:_`, false, lists, m)
    }
  }
}

handler.help = ["cmd"]
handler.tags = ["database"]
handler.command = /^cmd$/i
handler.premium = true

export default handler
