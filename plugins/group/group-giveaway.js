const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

let handler = async (m, { conn, usedPrefix, text, command, participants, isAdmin, senderKey }) => {
  conn.giveway = conn.giveway ? conn.giveway : {}
  const id = m.chat
  const d = new Date()
  const date = d.toLocaleDateString("id", { day: "numeric", month: "long", year: "numeric" })

  const args = (text || "").trim().split(/\s+/)
  const sub = (args[0] || "").toLowerCase()
  const sisaText = args.slice(1).join(" ") || m.quoted?.text || m.quoted?.caption || m.quoted?.description || ""

  const prefix = usedPrefix + command

  switch (sub) {
    case "roll":
    case "acak": {
      if (!isAdmin) return global.dfail("admin", m, conn)
      if (!(id in conn.giveway)) return m.reply(`_*Tidak ada GIVEAWAY berlangsung digrup ini!*_\n\n*${prefix} <hadiah>* - untuk memulai giveaway`)
      const absen = conn.giveway[id][1]
      if (absen.length <= 1) return m.reply("Minimal 2 orang untuk bisa roll")

      const winner = absen[Math.floor(Math.random() * absen.length)]
      const tag = `@${winner.split("@")[0]}`
      const loadd = ["■□ 10%", "□■ 20%", "■□ 30%", "□■ 40%", "■□ 50%", "□■ 60%", "■□ 70%", "□■ 80%", "■□ 90%", "*Mendapatkan Pemenangnya*"]

      const { key } = await m.reply("*Mencari Pemenangnya...*")
      for (let i = 0; i < loadd.length; i++) {
        await sleep(1000)
        await conn.sendMessage(m.chat, { text: loadd[i], edit: key })
      }

      await conn.reply(m.chat, `🎊 *CONGRATULATIONS* 🎉\n${tag} Kamu Pemenang Giveawaynya🎉\n\nTanggal: ${date}\n————————————————————————\n_*Note:* Hapus giveaway setelah selesai dengan menulis *${prefix} delete*_`, m, { contextInfo: { mentionedJid: absen } })
      break
    }

    case "list":
    case "cek":
    case "check": {
      if (!(id in conn.giveway)) return m.reply(`_*Tidak ada GIVEAWAY berlangsung digrup ini!*_\n\n*${prefix} <hadiah>* - untuk memulai giveaway`)
      const absen = conn.giveway[id][1]
      const list = absen.map((v, i) => `│ ${i + 1}. @${v.split("@")[0]}`).join("\n")

      conn.reply(m.chat, `*「 LIST MEMBER 」*\n\nTanggal: ${date}\n${conn.giveway[id][2]}\n\n┌ *Yang sudah ikut:*\n│ \n│ Total: ${absen.length}\n${list}\n│ \n└────`, m, { contextInfo: { mentionedJid: absen } })
      break
    }

    case "delete":
    case "hapus":
    case "del": {
      if (!isAdmin) return global.dfail("admin", m, conn)
      if (!(id in conn.giveway)) return m.reply(`_*Tidak ada GIVEAWAY berlangsung digrup ini!*_\n\n*${prefix} <hadiah>* - untuk memulai giveaway`)
      delete conn.giveway[id]
      conn.sendMessage(m.chat, { text: "*GIVEAWAY* telah selesai", mentions: participants.map((a) => a.id) })
      break
    }

    case "ikut":
    case "join": {
      if (!(id in conn.giveway)) return m.reply(`_*Tidak ada GIVEAWAY berlangsung digrup ini!*_\n\n*${prefix} <hadiah>* - untuk memulai giveaway`)
      const absen = conn.giveway[id][1]
      if (absen.includes(senderKey)) return m.reply("*Kamu sudah ikut!*")
      absen.push(senderKey)
      await m.reply(`*Done!*\n\n\`\`\`Total yang sudah ikut GIVEWAY sebanyak\`\`\`\n*${absen.length} Anggota*`)
      break
    }

    default: {
      if (text && text.trim()) {
        if (!isAdmin) return global.dfail("admin", m, conn)
        const hadiah = text.trim()
        if (id in conn.giveway) return m.reply(`_*Masih ada GIVEAWAY di chat ini!*_`)

        const capt = `Berhasil memulai giveaway!\n\n*${prefix} ikut* - untuk ikut giveaway\n*${prefix} list* - untuk cek yang ikut\n*${prefix} roll* - untuk mencari pemenang\n*${prefix} delete* - untuk hapus giveaway\n\n*INFORMASI:*\n\n${hadiah}`
        conn.giveway[id] = [m.reply(capt, false, { mentions: participants.map((a) => a.id) }), [], hadiah]
        return
      }

      const lists = [
        [`${prefix} ikut`, "1", "🎫 Ikut Giveaway\nIkut giveaway yang sedang berlangsung"],
        [`${prefix} list`, "2", "📋 Cek Peserta\nLihat siapa saja yang sudah ikut"],
        [`${prefix} roll`, "3", "🎲 Acak Pemenang\nCari pemenang secara acak"],
        [`${prefix} delete`, "4", "🗑️ Hapus Giveaway\nHapus giveaway yang berlangsung"],
      ]
      await conn.textList(m.chat, `*🎁 GIVEAWAY*\n\n_Kelola giveaway di grup ini_\n\n*Cara mulai giveaway:*\n> ${prefix} <hadiah>\n\n_Contoh: ${prefix} Uang 10 Juta_\n\n_Pilih menu di bawah:_`, false, lists, m)
    }
  }
}

handler.help = ["giveaway"]
handler.tags = ["group"]
handler.command = /^giveaway$/i
handler.group = true

export default handler
