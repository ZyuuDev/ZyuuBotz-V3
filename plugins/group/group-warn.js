import { checkUser } from "../../lib/checkUser.js"

const WARN_LIMIT = 5

let handler = async (m, { senderKey, conn, usedPrefix, command, text }) => {
  const args = (text || "").trim().split(/\s+/)
  const sub = (args[0] || "").toLowerCase()
  const sisaText = args.slice(1).join(" ")
  const prefix = usedPrefix + command

  let who = m.mentionedJid[0] ? m.mentionedJid[0] : m.quoted ? m.quoted.sender : sisaText ? sisaText.replace(/[^0-9]/g, "") + "@s.whatsapp.net" : false

  switch (sub) {
    case "add":
    case "tambah": {
      if (!who) return m.reply(`Reply atau tag orangnya! \n\nContoh : \n${prefix} add @${senderKey.split("@")[0]}`, false, { mentions: [senderKey] })
      const quotedKey = await checkUser(conn, who)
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
      break
    }

    case "del":
    case "hapus":
    case "delete": {
      if (!who) return m.reply(`Reply atau tag orangnya! \n\nContoh : \n${prefix} del @${senderKey.split("@")[0]}`, false, { mentions: [senderKey] })
      const quotedKey = await checkUser(conn, who)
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
      const capt = `*⚠️ WARN*

_Kelola warning member di grup ini_

*Subcommand :*
> *${prefix} add @user* — Tambah warning
> *${prefix} del @user* — Hapus warning

*Contoh :*
${prefix} add @${senderKey.split("@")[0]}`
      m.reply(capt, false, { mentions: [senderKey] })
    }
  }
}

handler.help = ["warn"]
handler.tags = ["group"]
handler.command = /^warn$/i
handler.admin = true
handler.group = true

export default handler
