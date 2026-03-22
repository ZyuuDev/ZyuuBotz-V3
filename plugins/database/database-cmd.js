let handler = async (m, { conn, senderKey, text, usedPrefix, command }) => {
  const sticker = global.db.data.users[senderKey].sticker
  const args = (text || "").trim().split(/\s+/)
  const sub = (args[0] || "").toLowerCase()
  const sisaText = args.slice(1).join(" ")
  const prefix = usedPrefix + command

  switch (sub) {
    case "set":
    case "add": {
      if (!m.quoted) return m.reply(`Balas stiker dengan perintah *${prefix} set <teks>*`)
      if (!m.quoted.fileSha256) return m.reply("SHA256 Hash Missing")
      if (!sisaText) return m.reply(`Penggunaan:\n${prefix} set <teks>\n\nContoh:\n${prefix} set tes`)
      const hash = m.quoted.fileSha256.toString("base64")
      if (sticker[hash] && sticker[hash].locked) return m.reply("Kamu tidak memiliki izin untuk mengubah perintah stiker ini")
      sticker[hash] = { text: sisaText, mentionedJid: m.mentionedJid, creator: senderKey, at: +new Date(), locked: false }
      m.reply(`Berhasil!`)
      break
    }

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
      conn.reply(m.chat, `*DAFTAR HASH*\n\`\`\`\n${entries.map(([key, value], index) => `${index + 1}. ${value.locked ? `(Terkunci) ${key}` : key} : ${value.text}`).join("\n")}\n\`\`\``.trim(), m, { mentions: Object.values(sticker).map((x) => x.mentionedJid).reduce((a, b) => [...a, ...b], []) }, { smlcap: true, except: Object.keys(sticker) })
      break
    }

    default: {
      const capt = `*🎨 STICKER CMD*

_Kelola sticker command_

*Subcommand :*
> *${prefix} set <teks>* — Set command pada sticker (reply sticker)
> *${prefix} del* — Hapus command sticker (reply sticker)
> *${prefix} list* — Lihat daftar sticker command

*Contoh :*
${prefix} set tes`
      m.reply(capt)
    }
  }
}

handler.help = ["cmd"]
handler.tags = ["database"]
handler.command = /^cmd$/i
handler.premium = true

export default handler
