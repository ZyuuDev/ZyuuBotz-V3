import uploadFile from "../../lib/uploadFile.js"

let handler = async (m, { conn, text, command, usedPrefix }) => {
  const store = global.db.data.chats[m.chat].store
  const args = (text || "").trim().split(/\s+/)
  const sub = (args[0] || "").toLowerCase() || /list/i.test(command) ? "list" : ""
  const sisaText = args.slice(1).join(" ")
  const prefix = usedPrefix + command

  switch (sub) {
    case "add":
    case "tambah": {
      const [cmdRaw, captionRaw] = sisaText.split("@")
      const cmd = (cmdRaw || "").trim()
      const caption = (captionRaw || "").trim()
      if (!cmd) return m.reply(`Masukan nama command! \n\nContoh : \n${prefix} add diamond`)
      if (typeof store[cmd] !== "undefined") return m.reply("Command tersebut telah ada!")
      const q = m.quoted ? m.quoted : m
      const mime = (q.msg || q).mimetype || ""
      if (cmd && !caption && !m.quoted && !/image\/(jpe?g|png)|video\/mp4/.test(mime)) return m.reply(`Masukan isi command \n\nContoh : \n${prefix} add diamond@List Harga Diamond...`)
      if (!cmd && !/image\/(jpe?g|png)|video\/mp4/.test(mime)) return m.reply(`Hanya support image atau video`)

      if (/image\/(jpe?g|png)|video\/mp4/.test(mime)) {
        const media = await q.download()
        const files = await uploadFile(media)
        store[cmd] = { command: cmd, media: files, caption: caption ? caption : m.quoted ? m.quoted.text : "" }
      } else {
        store[cmd] = { command: cmd, media: false, caption: caption ? caption : m.quoted ? m.quoted.text : "" }
      }
      m.reply(`Sukses menambahkan command ${cmd} kedalam menu store`)
      break
    }

    case "del":
    case "hapus":
    case "delete": {
      const cmd = sisaText.trim()
      if (!cmd) return m.reply(`Masukan nama command! \n\nContoh : \n${prefix} del diamond`)
      if (!store || !store.hasOwnProperty(cmd)) return m.reply(`Nama command tersebut tidak ditemukan`)
      delete store[cmd]
      m.reply(`Sukses menghapus command ${cmd}`)
      break
    }

    case "list":
    case "daftar": {
      const list = Object.values(store)
      if (list.length === 0) return m.reply("Belum ada list di grup ini")
      list.sort((a, b) => a.command.localeCompare(b.command))
      const lists = list.map((v, i) => [v.command, (i + 1).toString(), v.command])
      await conn.textList(m.chat, `Terdapat *${list.length} List*`, false, lists, m)
      break
    }

    case "update":
    case "edit": {
      const [cmdRaw, captionRaw] = sisaText.split("@")
      const cmd = (cmdRaw || "").trim()
      const caption = (captionRaw || "").trim()
      if (!cmd) return m.reply(`Masukan nama command! \n\nContoh : \n${prefix} update diamond`)
      if (typeof store[cmd] === "undefined") return m.reply("Command tidak ada!")
      const q = m.quoted ? m.quoted : m
      const mime = (q.msg || q).mimetype || ""
      if (cmd && !caption && !m.quoted && !/image\/(jpe?g|png)|video\/mp4/.test(mime)) return m.reply(`Masukan isi command \n\nContoh : \n${prefix} update diamond@List Harga Diamond...`)
      if (!cmd && !/image\/(jpe?g|png)|video\/mp4/.test(mime)) return m.reply(`Hanya support image atau video`)

      if (/image\/(jpe?g|png)|video\/mp4/.test(mime)) {
        const media = await q.download()
        const files = await uploadFile(media)
        store[cmd] = { command: cmd, media: files, caption: caption ? caption : m.quoted ? m.quoted.text : "" }
      } else {
        store[cmd] = { command: cmd, media: false, caption: caption ? caption : m.quoted ? m.quoted.text : "" }
      }
      m.reply(`Sukses meng-update command ${cmd} kedalam menu store`)
      break
    }

    default: {
      const capt = `*🏪 STORE*

_Kelola store command di grup ini_

*Subcommand :*
> *${prefix} add <nama>@<isi>* — Tambah command
> *${prefix} del <nama>* — Hapus command
> *${prefix} list* — Lihat daftar command
> *${prefix} update <nama>@<isi>* — Update command

*Contoh :*
${prefix} add diamond@List Harga Diamond...`
      m.reply(capt)
    }
  }
}

handler.help = ["store"]
handler.tags = ["store"]
handler.command = /^store|list$/i
handler.group = true
handler.admin = true

export default handler
