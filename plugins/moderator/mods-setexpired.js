import { msToDuration } from "../../lib/func.js"

let handler = async (m, { conn, args, usedPrefix, command }) => {
  if (!args[0] || isNaN(args[0])) return m.reply(`Masukkan angka mewakili jumlah hari !\n*Misal : ${usedPrefix + command} 30*`)

  let who
  if (m.isGroup) who = args[1] ? args[1] : m.chat
  else who = args[1]

  var jumlahHari = 86400000 * args[0]
  var now = new Date() * 1
  if (now < global.db.data.chats[who].expired) global.db.data.chats[who].expired += jumlahHari
  else global.db.data.chats[who].expired += now + jumlahHari
  conn.reply(m.chat, `Berhasil menetapkan hari kadaluarsa untuk Grup ini selama ${args[0]} hari.\n\nHitung Mundur : ${msToDuration(global.db.data.chats[who].expired - now)}`, m)
}
handler.help = ["addexpired"]
handler.tags = ["mods"]
handler.command = /^(set(sewa|expired)|add(sewa|expired))$/i
handler.mods = true

export default handler
