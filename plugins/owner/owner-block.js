import { checkUser } from "../../lib/checkUser.js"

let handler = async (m, { senderKey, text, conn, usedPrefix, command }) => {
  const args = (text || "").trim().split(/\s+/)
  const sub = (args[0] || "").toLowerCase()
  const sisaText = args.slice(1).join(" ")
  const prefix = usedPrefix + command

  const who = m.mentionedJid[0] ? m.mentionedJid[0] : m.quoted ? m.quoted.sender : false

  switch (sub) {
    case "un":
    case "hapus":
    case "del": {
      const unWho = m.mentionedJid[0] ? m.mentionedJid[0] : m.quoted ? m.quoted.sender : sisaText ? sisaText.replace(/[^0-9]/g, "") + "@s.whatsapp.net" : false
      if (!unWho) return conn.reply(m.chat, `*Contoh:*\n${prefix} un @${senderKey.split("@")[0]}`, m, { mentions: [senderKey] })
      const quotedKey = await checkUser(conn, unWho)
      if (quotedKey) {
        await conn.updateBlockStatus(quotedKey, "unblock")
        conn.reply(m.chat, `Sukses unblock @${quotedKey.split("@")[0]}`, m, { mentions: [quotedKey] })
      } else {
        conn.reply(m.chat, `*Contoh:*\n${prefix} un @${senderKey.split("@")[0]}`, m, { mentions: [senderKey] })
      }
      break
    }

    default: {
      if (who) {
        const quotedKey = await checkUser(conn, who)
        if (quotedKey) {
          await conn.updateBlockStatus(quotedKey, "block")
          conn.reply(m.chat, `Sukses block @${quotedKey.split("@")[0]}`, m, { mentions: [quotedKey] })
        } else {
          conn.reply(m.chat, `*Contoh:*\n${prefix} @${senderKey.split("@")[0]}`, m, { mentions: [senderKey] })
        }
        return
      }

      const lists = [[`${prefix} un`, "1", "🔓 Unblock User\nUnblock user yang sudah diblokir"]]
      await conn.textList(m.chat, `*🚫 BLOCK*\n\n_Kelola block/unblock user_\n\n*Cara block user:*\n> ${prefix} @user\n\n_Contoh: ${prefix} @${senderKey.split("@")[0]}_\n\n_Pilih menu di bawah:_`, false, lists, m, { mentions: [senderKey] })
    }
  }
}

handler.help = ["block"]
handler.tags = ["owner"]
handler.command = /^block$/i
handler.owner = true

export default handler
