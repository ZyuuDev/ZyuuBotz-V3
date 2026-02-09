import { msToDuration } from "../../lib/func.js"

let handler = async (m, { conn, args, usedPrefix, command }) => {
  let who
  if (m.isGroup) who = args[1] ? args[1] : m.chat
  else who = args[1]
  if (global.db.data.chats[who].expired < 1) return m.reply(`Group Ini Tidak DiSet Expired !`)

  var now = new Date() * 1

  conn.reply(
    m.chat,
    `*––––––『 EXPIRED 』––––––*
${msToDuration(global.db.data.chats[who].expired - now)}`,
    m,
  )
}
handler.help = ["cekexpired"]
handler.tags = ["group"]
handler.command = /^((cek)?expired)$/i
handler.group = true

export default handler
