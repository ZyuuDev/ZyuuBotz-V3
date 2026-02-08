let handler = async (m, { conn, args }) => {
  let who
  if (m.isGroup) who = args[0] ? args[0] : m.chat
  else who = args[0]

  if (new Date() * 1 < global.db.data.chats[who].expired) global.db.data.chats[who].expired = false
  else global.db.data.chats[who].expired = false
  conn.reply(m.chat, `Berhasil menghapus hari kadaluarsa untuk Grup ini`, m)
}
handler.help = ["delexpired"]
handler.tags = ["mods"]
handler.command = /^(delexpired|delsewa)$/i
handler.mods = true

export default handler
