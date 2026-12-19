import { saveStoreMedia, deleteStoreMedia } from "../../lib/storeMedia.js"

let handler = async (m, { conn, text, command, usedPrefix }) => {
  const store = global.db.data.chats[m.chat].store
  const prefix = usedPrefix + command
  const sub = /list/i.test(command) ? "list" : (text || "").trim().split(/\s+/)[0]?.toLowerCase() || ""
  const sisaText = (text || "").trim().split(/\s+/).slice(1).join(" ")

  switch (sub) {
    case "del":
    case "hapus":
    case "delete": {
      if (sisaText) {
        const cmd = sisaText.trim()
        if (!store || !Object.prototype.hasOwnProperty.call(store, cmd)) return m.reply(`⚠️ Command *${cmd}* tidak ditemukan`)
        if (store[cmd].media) await deleteStoreMedia(store[cmd].media)
        delete store[cmd]
        return m.reply(`✅ Sukses menghapus command *${cmd}*`)
      }

      const list = Object.values(store)
      if (list.length === 0) return m.reply("📭 Belum ada command di store grup ini")
      list.sort((a, b) => a.command.localeCompare(b.command))
      const lists = list.map((v, i) => [`${prefix} delcmd ${v.command}`, (i + 1).toString(), `🗑️ ${v.command}\nHapus command "${v.command}"`])
      await conn.textList(m.chat, `*🗑️ HAPUS COMMAND*\n\n_Pilih command yang ingin dihapus:_`, false, lists, m)
      break
    }

    case "delcmd": {
      const cmd = sisaText.trim()
      if (!cmd) return m.reply("⚠️ Nama command tidak boleh kosong")
      if (!store || !Object.prototype.hasOwnProperty.call(store, cmd)) return m.reply(`⚠️ Command *${cmd}* tidak ditemukan`)
      if (store[cmd].media) await deleteStoreMedia(store[cmd].media)
      delete store[cmd]
      m.reply(`✅ Sukses menghapus command *${cmd}*`)
      break
    }

    case "list":
    case "daftar": {
      const list = Object.values(store)
      if (list.length === 0) return m.reply("📭 Belum ada command di store grup ini")
      list.sort((a, b) => a.command.localeCompare(b.command))
      const lists = list.map((v, i) => [v.command, (i + 1).toString(), `📦 ${v.command}`])
      await conn.textList(m.chat, `*📋 DAFTAR STORE*\n\nTerdapat *${list.length}* command`, false, lists, m)
      break
    }

    case "update":
    case "edit": {
      if (sisaText) {
        const pipeIdx = sisaText.indexOf("|")
        const cmd = (pipeIdx === -1 ? sisaText : sisaText.slice(0, pipeIdx)).trim()
        const captionRaw = pipeIdx === -1 ? "" : sisaText.slice(pipeIdx + 1)
        const caption = (captionRaw || "").trim()

        if (!cmd) return m.reply("⚠️ Nama command tidak boleh kosong")
        if (typeof store[cmd] === "undefined") return m.reply(`⚠️ Command *${cmd}* tidak ada di store`)

        const q = m.quoted ? m.quoted : m
        const mime = (q.msg || q).mimetype || ""

        if (!caption && !m.quoted && !/image\/(jpe?g|png)|video\/mp4/.test(mime)) {
          return m.reply(`📝 *Masukan isi/caption baru untuk command "${cmd}"*\n\n_Atau kirim/reply image/video dengan caption_\n\nContoh:\n${prefix} update ${cmd}|isi caption`)
        }

        if (/image\/(jpe?g|png)|video\/mp4/.test(mime)) {
          if (store[cmd].media) await deleteStoreMedia(store[cmd].media)
          const media = await q.download()
          const { filePath } = await saveStoreMedia(media)
          store[cmd] = { command: cmd, media: filePath, caption: caption || (m.quoted ? m.quoted.text : "") }
        } else {
          if (store[cmd].media) await deleteStoreMedia(store[cmd].media)
          store[cmd] = { command: cmd, media: false, caption: caption || (m.quoted ? m.quoted.text : "") }
        }

        return m.reply(`✅ Sukses meng-update command *${cmd}*`)
      }

      const list = Object.values(store)
      if (list.length === 0) return m.reply("📭 Belum ada command di store grup ini")
      list.sort((a, b) => a.command.localeCompare(b.command))
      const lists = list.map((v, i) => [`${prefix} updatecmd ${v.command}`, (i + 1).toString(), `✏️ ${v.command}\nUpdate command "${v.command}"`])
      await conn.textList(m.chat, `*✏️ UPDATE COMMAND*\n\n_Pilih command yang ingin diupdate:_`, false, lists, m)
      break
    }

    case "updatecmd": {
      const pipeIdx = sisaText.indexOf("|")
      const cmd = (pipeIdx === -1 ? sisaText : sisaText.slice(0, pipeIdx)).trim()
      const captionRaw = pipeIdx === -1 ? "" : sisaText.slice(pipeIdx + 1)
      const caption = (captionRaw || "").trim()

      if (!cmd) return m.reply("⚠️ Nama command tidak boleh kosong")
      if (typeof store[cmd] === "undefined") return m.reply(`⚠️ Command *${cmd}* tidak ada di store`)

      const q = m.quoted ? m.quoted : m
      const mime = (q.msg || q).mimetype || ""

      if (!caption && !m.quoted && !/image\/(jpe?g|png)|video\/mp4/.test(mime)) {
        return m.reply(`📝 *Masukan isi/caption baru untuk command "${cmd}"*\n\n_Atau kirim/reply image/video dengan caption_\n\nContoh:\n${prefix} update ${cmd}|isi caption`)
      }

      if (/image\/(jpe?g|png)|video\/mp4/.test(mime)) {
        if (store[cmd].media) await deleteStoreMedia(store[cmd].media)
        const media = await q.download()
        const { filePath } = await saveStoreMedia(media)
        store[cmd] = { command: cmd, media: filePath, caption: caption || (m.quoted ? m.quoted.text : "") }
      } else {
        if (store[cmd].media) await deleteStoreMedia(store[cmd].media)
        store[cmd] = { command: cmd, media: false, caption: caption || (m.quoted ? m.quoted.text : "") }
      }

      m.reply(`✅ Sukses meng-update command *${cmd}*`)
      break
    }

    default: {
      if (text && text.trim()) {
        const input = text.trim()
        const pipeIdx = input.indexOf("|")
        const cmd = (pipeIdx === -1 ? input : input.slice(0, pipeIdx)).trim()
        const caption = (pipeIdx === -1 ? "" : input.slice(pipeIdx + 1)).trim()

        if (typeof store[cmd] !== "undefined") return m.reply("⚠️ Command tersebut sudah ada! Gunakan menu *Update* untuk mengubahnya.")

        const q = m.quoted ? m.quoted : m
        const mime = (q.msg || q).mimetype || ""

        if (cmd && !caption && !m.quoted && !/image\/(jpe?g|png)|video\/mp4/.test(mime)) {
          return m.reply(`📝 *Masukan isi/caption untuk command "${cmd}"*\n\n_Atau kirim/reply image/video dengan caption_\n\nContoh:\n${prefix} ${cmd}|isi caption`)
        }

        if (/image\/(jpe?g|png)|video\/mp4/.test(mime)) {
          const media = await q.download()
          const { filePath } = await saveStoreMedia(media)
          store[cmd] = { command: cmd, media: filePath, caption: caption || (m.quoted ? m.quoted.text : "") }
        } else {
          store[cmd] = { command: cmd, media: false, caption: caption || (m.quoted ? m.quoted.text : "") }
        }

        m.reply(`✅ Sukses menambahkan command *${cmd}* ke store`)
        return
      }

      const lists = [
        [`${prefix} del`, "1", "🗑️ Hapus Command\nHapus command yang sudah ada"],
        [`${prefix} list`, "2", "📋 Daftar Command\nLihat semua command di store"],
        [`${prefix} update`, "3", "✏️ Update Command\nPerbarui isi command yang sudah ada"],
      ]
      await conn.textList(m.chat, `*🏪 STORE*\n\n_Kelola store command di grup ini_\n\n*Cara tambah command:*\n> ${prefix} <nama>|<caption>\n\n_Contoh: ${prefix} diamond|Harga diamond 100rb_\n\n_Pilih menu di bawah:_`, false, lists, m)
    }
  }
}

handler.help = ["store"]
handler.tags = ["store"]
handler.command = /^(store(?:list)?|list)$/i
handler.group = true
handler.admin = true

export default handler
