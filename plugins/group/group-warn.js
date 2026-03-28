import { checkUser } from "../../lib/checkUser.js"

const WARN_LIMIT = 5

let handler = async (m, { senderKey, conn, usedPrefix, command, text }) => {
  const args = (text || "").trim().split(/\s+/)
  const sub = (args[0] || "").toLowerCase()
  const sisaText = args.slice(1).join(" ")
  const prefix = usedPrefix + command

  let who = m.mentionedJid[0] ? m.mentionedJid[0] : m.quoted ? m.quoted.sender : false

  switch (sub) {
    case "del":
    case "hapus":
    case "delete": {
      const delWho = m.mentionedJid[0] ? m.mentionedJid[0] : m.quoted ? m.quoted.sender : sisaText ? sisaText.replace(/[^0-9]/g, "") + "@s.whatsapp.net" : false
      if (!delWho) return m.reply(`Reply atau tag orangnya! \n\nContoh : \n${prefix} del @${senderKey.split("@")[0]}`, false, { mentions: [senderKey] })
      const quotedKey = await checkUser(conn, delWho)
      const chat = global.db.data.chats[m.chat]
      const user = chat.member[quotedKey]
      if (!user) return m.reply(`User tersebut tidak ada di Database!`)

      if (user.warn === 0) {
        await m.reply(`User tersebut tidak memiliki warn`)
      } else {
        user.warn -= 1
        await m.reply(`Sukses menghapus warning user \nWarning user ${user.warn}/${WARN_LIMIT}`)
      }
      break
    }

    default: {
      if (who || m.mentionedJid[0] || m.quoted) {
        const target = m.mentionedJid[0] ? m.mentionedJid[0] : m.quoted ? m.quoted.sender : false
        if (!target) return m.reply(`Reply atau tag orangnya! \n\nContoh : \n${prefix} @${senderKey.split("@")[0]}`, false, { mentions: [senderKey] })
        const quotedKey = await checkUser(conn, target)
        const chat = global.db.data.chats[m.chat]
        const user = chat.member[quotedKey]
        if (!user) return m.reply(`User tersebut tidak ada di Database!`)

        user.warn += 1
        if (user.warn >= WARN_LIMIT) {
          await conn.reply(m.chat, `Warning user tersebut sudah lebih dari ${WARN_LIMIT} maka akan dikick`, m)
          await conn.groupParticipantsUpdate(m.chat, [quotedKey], "remove")
          user.warn = 0
        } else {
          await conn.reply(m.chat, `Sukses memberi warning kepada user \nWarning user ${user.warn}/${WARN_LIMIT}`, m)
        }
        return
      }

      const lists = [[`${prefix} del`, "1", "🗑️ Hapus Warning\nKurangi warning member (tag/reply user)"]]
      await conn.textList(m.chat, `*⚠️ WARN*\n\n_Kelola warning member di grup ini_\n\n*Cara memberi warning:*\n> ${prefix} @user\n\n_Contoh: ${prefix} @${senderKey.split("@")[0]}_\n\n_Pilih menu di bawah:_`, false, lists, m, { mentions: [senderKey] })
    }
  }
}

handler.help = ["warn"]
handler.tags = ["group"]
handler.command = /^warn$/i
handler.admin = true
handler.group = true

export default handler
