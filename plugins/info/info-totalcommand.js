import { timeAgo, toRupiah } from "../../lib/func.js"

let handler = async (m, { conn, groupMetadata }) => {
  let user = global.db.data.users
  let member = Object.keys(user)
    .filter((v) => typeof user[v].commandTotal != "undefined" && v != conn.user.jid)
    .sort((a, b) => {
      const totalA = user[a].command
      const totalB = user[b].command
      return totalB - totalA
    })
  let nomor = 1
  let commandToday = 0
  let commandTotal = 0
  for (let number of member) {
    commandToday += user[number].command
    commandTotal += user[number].commandTotal
  }
  let head = `Total command user hari ini: ${toRupiah(commandToday)} \nTotal semua command: ${toRupiah(commandTotal)} \n\n`
  let caption = ""
  for (let i = 0; i < member.length; i++) {
    if (typeof user[member[i]] != "undefined" && nomor != 21) {
      caption += `*${nomor++}.* ${await conn.getName(member[i])}\n`
      caption += `Chat Today : ${toRupiah(user[member[i]].command)}\n`
      caption += `Total Chat : ${toRupiah(user[member[i]].commandTotal)}\n`
      caption += `Last Chat : ${getTime(user[member[i]].lastseen)}\n\n`
    }
  }
  await m.reply(head + caption.trim())
}
handler.help = ["totalcommand"]
handler.tags = ["info"]
handler.command = /^(totalcommand(all)?)$/i
export default handler
