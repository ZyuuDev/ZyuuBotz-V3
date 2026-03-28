import { saveStoreMedia, deleteStoreMedia } from "../../lib/storeMedia.js"

let handler = async (m, { conn, text, command, usedPrefix }) => {
  const store = global.db.data.chats[m.chat].store
  const prefix = usedPrefix + command
  const sub = (text || "").trim().split(/\s+/)[0]?.toLowerCase() || ""
  const sisaText = (text || "").trim().split(/\s+/).slice(1).join(" ")

  switch (sub) {
    case "add":
    case "tambah": {
      if (!sisaText) return conn.textInput(m.chat, `📝 *Masukan nama command yang ingin ditambahkan*\n\n_Contoh: diamond_`, false, `${prefix} addcmd INPUT`, m)
      // fallthrough to addcmd
    }
    case "addcmd": {
      const input = sub === "addcmd" ? sisaText : sisaText
      const [cmdRaw, captionRaw] = input.split("@")
      const cmd = (cmdRaw || "").trim()
      const caption = (captionRaw || "").trim()

      if (!cmd) return conn.textInput(m.chat, `📝 *Masukan nama command yang ingin ditambahkan*\n\n_Contoh: diamond_`, false, `${prefix} addcmd INPUT`, m)
      if (typeof store[cmd] !== "undefined") return m.reply("⚠️ Command tersebut sudah ada! Gunakan menu *Update* untuk mengubahnya.")

      const q = m.quoted ? m.quoted : m
      const mime = (q.msg || q).mimetype || ""

      if (cmd && !caption && !m.quoted && !/image\/(jpe?g|png)|video\/mp4/.test(mime)) {
        return conn.textInput(m.chat, `📝 *Masukan isi/caption untuk command "${cmd}"*\n\n_Atau kirim/reply image/video dengan caption_`, false, `${prefix} addcmd ${cmd}@INPUT`, m)
      }

      if (/image\/(jpe?g|png)|video\/mp4/.test(mime)) {
        const media = await q.download()
        const { filePath } = await saveStoreMedia(media)
        store[cmd] = { command: cmd, media: filePath, caption: caption || (m.quoted ? m.quoted.text : "") }
      } else {
        store[cmd] = { command: cmd, media: false, caption: caption || (m.quoted ? m.quoted.text : "") }
      }

      m.reply(`✅ Sukses menambahkan command *${cmd}* ke store`)
      break
    }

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
        const [cmdRaw, captionRaw] = sisaText.split("@")
        const cmd = (cmdRaw || "").trim()
        const caption = (captionRaw || "").trim()

        if (!cmd) return m.reply("⚠️ Nama command tidak boleh kosong")
        if (typeof store[cmd] === "undefined") return m.reply(`⚠️ Command *${cmd}* tidak ada di store`)

        const q = m.quoted ? m.quoted : m
        const mime = (q.msg || q).mimetype || ""

        if (!caption && !m.quoted && !/image\/(jpe?g|png)|video\/mp4/.test(mime)) {
          return conn.textInput(m.chat, `📝 *Masukan isi/caption baru untuk command "${cmd}"*\n\n_Atau kirim/reply image/video dengan caption_`, false, `${prefix} updatecmd ${cmd}@INPUT`, m)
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
      const [cmdRaw, captionRaw] = sisaText.split("@")
      const cmd = (cmdRaw || "").trim()
      const caption = (captionRaw || "").trim()

      if (!cmd) return m.reply("⚠️ Nama command tidak boleh kosong")
      if (typeof store[cmd] === "undefined") return m.reply(`⚠️ Command *${cmd}* tidak ada di store`)

      const q = m.quoted ? m.quoted : m
      const mime = (q.msg || q).mimetype || ""

      if (!caption && !m.quoted && !/image\/(jpe?g|png)|video\/mp4/.test(mime)) {
        return conn.textInput(m.chat, `📝 *Masukan isi/caption baru untuk command "${cmd}"*\n\n_Atau kirim/reply image/video dengan caption_`, false, `${prefix} updatecmd ${cmd}@INPUT`, m)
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
      const lists = [
        [`${prefix} add`, "1", "➕ Tambah Command\nTambahkan command baru ke store"],
        [`${prefix} del`, "2", "🗑️ Hapus Command\nHapus command yang sudah ada"],
        [`${prefix} list`, "3", "📋 Daftar Command\nLihat semua command di store"],
        [`${prefix} update`, "4", "✏️ Update Command\nPerbarui isi command yang sudah ada"],
      ]
      await conn.textList(m.chat, `*🏪 STORE*\n\n_Kelola store command di grup ini_\n_Pilih menu di bawah:_`, false, lists, m)
    }
  }
}

handler.help = ["store"]
handler.tags = ["store"]
handler.command = /^store|list$/i
handler.group = true
handler.admin = true

export default handler
