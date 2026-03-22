import { checkUser } from "../../lib/checkUser.js"

let handler = async (m, { senderKey, text, conn, usedPrefix, command }) => {
  const args = (text || "").trim().split(/\s+/)
  const sub = (args[0] || "").toLowerCase()
  const sisaText = args.slice(1).join(" ")
  const prefix = usedPrefix + command

  const who = m.mentionedJid[0] ? m.mentionedJid[0] : m.quoted ? m.quoted.sender : sisaText ? sisaText.replace(/[^0-9]/g, "") + "@s.whatsapp.net" : false
  const why = `*Contoh:*\n${prefix} ${sub || "add"} @${senderKey.split("@")[0]}`

  switch (sub) {
    case "add":
    case "tambah": {
      if (!who) return conn.reply(m.chat, why, m, { mentions: [senderKey] })
      const quotedKey = await checkUser(conn, who)
      if (quotedKey) {
        await conn.updateBlockStatus(quotedKey, "block")
        conn.reply(m.chat, `Sukses block @${quotedKey.split("@")[0]}`, m, { mentions: [quotedKey] })
      } else {
        conn.reply(m.chat, why, m, { mentions: [senderKey] })
      }
      break
    }

    case "un":
    case "hapus":
    case "del": {
      if (!who) return conn.reply(m.chat, why, m, { mentions: [senderKey] })
      const quotedKey = await checkUser(conn, who)
      if (quotedKey) {
        await conn.updateBlockStatus(quotedKey, "unblock")
        conn.reply(m.chat, `Sukses unblock @${quotedKey.split("@")[0]}`, m, { mentions: [quotedKey] })
      } else {
        conn.reply(m.chat, why, m, { mentions: [senderKey] })
      }
      break
    }

    default: {
      const capt = `*🚫 BLOCK*

_Kelola block/unblock user_

*Subcommand :*
> *${prefix} add @user* — Block user
> *${prefix} un @user* — Unblock user

*Contoh :*
${prefix} add @${senderKey.split("@")[0]}`
      conn.reply(m.chat, capt, m, { mentions: [senderKey] })
    }
  }
}

handler.help = ["block"]
handler.tags = ["owner"]
handler.command = /^block$/i
handler.owner = true

export default handler