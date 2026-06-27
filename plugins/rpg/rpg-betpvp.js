import { checkUser } from "../../lib/checkUser.js"

const items = ["money", "chip"]

let handler = async (m, { senderKey, conn, args, usedPrefix, command }) => {
  conn.judipvp = conn.judipvp ? conn.judipvp : {}

  if (Object.values(conn.judipvp).find((room) => room.id.startsWith("judipvp") && [room.p, room.p2].includes(senderKey))) {
    return m.reply("Lu masih ada meja judi yang belum selesai! Tamatin dulu ntu.")
  }

  let musuh = m.mentionedJid[0] ? m.mentionedJid[0] : m.quoted ? m.quoted.sender.replace(/[^0-9]/g, "") + "@s.whatsapp.net" : false
  if (Object.values(conn.judipvp).find((room) => room.id.startsWith("judipvp") && [room.p, room.p2].includes(musuh))) {
    return m.reply(`Lawan lu lagi di-lock meja judi orang lain. Tunggu dia kelar dulu ya :(`)
  }

  const quotedKey = await checkUser(conn, musuh)

  let user = global.db.data.users
  let item = items.filter((v) => v in user[senderKey] && typeof user[senderKey][v] == "number")
  let type = (args[0] || "").toLowerCase()
  let count = (args[1] && number(parseInt(args[1])) ? Math.max(parseInt(args[1]), 1) : /all/i.test(args[1]) ? Math.floor(parseInt(user[senderKey][type])) : 1) * 1
  let id = "judipvp_" + new Date() * 1

  if (!item.includes(type)) return m.reply(`🎲 *JUDI PVP*\n\nItem taruhan:\n• Money\n• Chip\n\nContoh: ${usedPrefix + command} money 10000 @tag_lawan`)
  if (!count || !quotedKey) return m.reply(`Format salah bro!\nContoh: ${usedPrefix + command} money 10000 @${senderKey.split("@")[0]}`)
  if (quotedKey === senderKey) return m.reply("Mau judi lawan diri sendiri? Lu kira ini mind game? 🤡")
  if (user[senderKey][type] < count) return m.reply(`${type} lu kaga cukup buat taruhan segini!`)

  conn.judipvp[id] = {
    chat: await conn.reply(m.chat, `🎲 *TANTANGAN JUDI PVP!*\n\n@${senderKey.split("@")[0]} menantang @${quotedKey.split("@")[0]} bertaruh *${count.toLocaleString("id-ID")} ${type}*!\n\nMau terima? Ketik *Y* (terima) atau *N* (ogah).\n⏳ _Auto-cancel dalam 60 detik._`, m, {
      contextInfo: { mentionedJid: [senderKey, quotedKey] },
    }),
    id: id,
    p: senderKey,
    p2: quotedKey,
    type: type,
    status: "wait",
    taruhan: count,
    waktu: setTimeout(() => {
      if (conn.judipvp[id]) conn.reply(m.chat, `⏳ _Tantangan judi PVP expired. @${quotedKey.split("@")[0]} ga respon._`, m, { contextInfo: { mentionedJid: [quotedKey] } })
      delete conn.judipvp[id]
    }, 60000),
  }
}
handler.help = ["judipvp"]
handler.tags = ["rpg"]
handler.command = /^(judipvp)$/i
handler.register = true
handler.group = true
handler.rpg = true
export default handler

function number(x = 0) {
  x = parseInt(x)
  return !isNaN(x) && typeof x == "number"
}
