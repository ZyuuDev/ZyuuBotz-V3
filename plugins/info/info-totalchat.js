import { timeAgo, toRupiah } from "../../lib/func.js"

let handler = async (m, { conn, groupMetadata }) => {
  let user = global.db.data.users
  let member = Object.keys(user)
    .filter((v) => typeof user[v].chatTotal != "undefined" && v != conn.user.jid)
    .sort((a, b) => {
      const totalA = user[a].chat
      const totalB = user[b].chat
      return totalB - totalA
    })
  let nomor = 1
  let chatToday = 0
  let chatTotal = 0
  for (let number of member) {
    chatToday += user[number].chat
    chatTotal += user[number].chatTotal
  }
  let head = `Total chat user hari ini: ${toRupiah(chatToday)} \nTotal semua chat: ${toRupiah(chatTotal)} \n\n`
  let caption = ""
  for (let i = 0; i < member.length; i++) {
    if (typeof user[member[i]] != "undefined" && nomor != 21) {
      caption += `*${nomor++}.* ${await conn.getName(member[i])}\n`
      caption += `Chat Today : ${toRupiah(user[member[i]].chat)}\n`
      caption += `Total Chat : ${toRupiah(user[member[i]].chatTotal)}\n`
      caption += `Last Chat : ${timeAgo(user[member[i]].lastseen)}\n\n`
    }
  }
  await m.reply(head + caption.trim())
}
handler.help = ["totalchat"]
handler.tags = ["info"]
handler.command = /^(totalchat(all)?)$/i
export default handler
