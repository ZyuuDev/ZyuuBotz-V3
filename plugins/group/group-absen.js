let handler = async (m, { conn, usedPrefix, command, text, isAdmin, senderKey }) => {
  const id = m.chat
  const prefix = usedPrefix + command

  if (!global.db.data.bots.absen[id]) {
    global.db.data.bots.absen[id] = {}
  }

  const data = global.db.data.bots.absen[id]
  const sub = (text || "").trim().toLowerCase()

  switch (sub) {
    case "start": {
      if (!isAdmin) return global.dfail("admin", m, conn)
      if (data.tanggal) return m.reply(`⚠️ Masih ada absen aktif di chat ini!\n\n_Gunakan menu *Hapus Absen* untuk menghapusnya_`)
      data.tanggal = new Date() * 1
      data.absen = []
      data.close = false
      m.reply("✅ Absen berhasil dimulai!\n\n_Ketik *" + prefix + "* untuk melakukan absen_")
      break
    }

    case "close": {
      if (!isAdmin) return global.dfail("admin", m, conn)
      if (!data.tanggal) return m.reply("⚠️ Tidak ada absen aktif di grup ini")
      if (data.close) return m.reply("⚠️ Absen sudah ditutup sebelumnya")
      data.close = true
      m.reply("✅ Absen berhasil ditutup!")
      break
    }

    case "delete": {
      if (!isAdmin) return global.dfail("admin", m, conn)
      if (!data.tanggal) return m.reply("⚠️ Tidak ada absen aktif di grup ini")
      delete global.db.data.bots.absen[id]
      m.reply("✅ Absen berhasil dihapus!")
      break
    }

    case "cek": {
      if (!data.tanggal) return m.reply("⚠️ Tidak ada absen aktif di grup ini")
      const formatted = formatAbsenList(data, prefix)
      m.reply(formatted, false, { contextInfo: { mentionedJid: data.absen } })
      break
    }

    case "konfirmasiabsen": {
      if (!data.tanggal) return m.reply("⚠️ Tidak ada absen aktif di grup ini")
      if (data.close) return m.reply("⚠️ Absen telah ditutup")
      if (data.absen.includes(senderKey)) return m.reply("⚠️ Kamu sudah absen")

      data.absen.push(senderKey)
      const formatted = formatAbsenList(data, prefix)
      const absenLists = buildAbsenMenu(data, prefix, isAdmin)
      await conn.textList(
        m.chat,
        `✅ Absen berhasil!\n\n${formatted}`,
        false,
        absenLists,
        m,
        { contextInfo: { mentionedJid: data.absen } }
      )
      break
    }

    default: {
      if (data.tanggal && !sub) {
        if (data.close) {
          if (!isAdmin) return m.reply("⚠️ Absen telah ditutup")

          const options = [
            [`${prefix} delete`, "Hapus"],
          ]
          await conn.textOptions(
            m.chat,
            `*📝 ABSEN*\n\nAbsen telah ditutup.\n_Pilih aksi:_`,
            false,
            options,
            m
          )
          return
        }

        if (data.absen.includes(senderKey)) return m.reply("⚠️ Kamu sudah absen")

        data.absen.push(senderKey)
        const formatted = formatAbsenList(data, prefix)
        const absenLists = buildAbsenMenu(data, prefix, isAdmin)
        await conn.textList(
          m.chat,
          `✅ Absen berhasil!\n\n${formatted}`,
          false,
          absenLists,
          m,
          { contextInfo: { mentionedJid: data.absen } }
        )
        return
      }

      const statusText = data.tanggal
        ? `Status: *${data.close ? "DITUTUP" : "AKTIF"}* | Peserta: *${data.absen?.length || 0}*`
        : "Status: *Belum dimulai*"

      const lists = []

      if (!data.tanggal) {
        lists.push([`${prefix} start`, "1", "Mulai Absen\nMembuat sesi absen baru untuk grup ini"])
      } else {
        lists.push([`${prefix} cek`, "1", "Cek Daftar Absen\nMelihat siapa saja pengguna yang sudah melakukan absen"])
        if (!data.close) {
          lists.push([`${prefix} close`, "2", "Tutup Sesi Absen\nMenutup sesi absen yang sedang berjalan"])
        }
        lists.push([`${prefix} delete`, data.close ? "2" : "3", "Hapus Sesi Absen\nMenghapus sesi absen secara keseluruhan dari sistem"])
      }

      await conn.textList(
        m.chat,
        `*📝 ABSEN*\n\n${statusText}\n\n*Cara absen:*\n> Ketik *${prefix}* (tanpa argumen)\n\n_Pilih menu di bawah:_`,
        false,
        lists,
        m
      )
    }
  }
}

function buildAbsenMenu(data, prefix, isAdmin) {
  const lists = []
  let idx = 1
  lists.push([`${prefix} cek`, String(idx++), "Cek Daftar Absen\nMelihat siapa saja pengguna yang sudah melakukan absen"])
  if (isAdmin && !data.close) {
    lists.push([`${prefix} close`, String(idx++), "Tutup Sesi Absen\nMenutup sesi absen yang sedang berjalan"])
  }
  if (isAdmin) {
    lists.push([`${prefix} delete`, String(idx++), "Hapus Sesi Absen\nMenghapus sesi absen secara keseluruhan dari sistem"])
  }
  return lists
}

function formatAbsenList(data, prefix) {
  const d = new Date(data.tanggal)
  const date = d.toLocaleDateString("id", {
    day: "numeric",
    month: "long",
    year: "numeric",
  })
  const list = data.absen.map((v, i) => `│ ${i + 1}. @${v.split`@`[0]}`).join("\n")

  return `*「 ABSEN 」${data.close ? " ( DITUTUP )*" : "*"}

Tanggal: ${date}

┌ *Yang sudah absen:*
│ 
│ Total: ${data.absen.length}
${list}
│ 
└────`.trim()
}

handler.help = ["absen"]
handler.tags = ["group"]
handler.command = /^(absen|hadir)$/i
handler.group = true

export default handler
