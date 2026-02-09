import { msToDuration, toRupiah } from "../../lib/func.js"

let handler = async (m, { senderKey }) => {
  let user = global.db.data.users[senderKey]
  let time = user.lastparming + 1800000
  if (new Date() - user.lastparming < 1800000) return m.reply(`Anda sudah lelah untuk bekerja\nTunggu selama ${msToDuration(time - new Date())} lagi`)
  let wood = `${Math.floor(Math.random() * 50)}`.trim()
  let money = `${Math.floor(Math.random() * 50000)}`.trim()
  user.wood += wood * 1
  user.money += money * 1
  user.lastparming = new Date() * 1
  m.reply(`Selamat kamu mendapatkan : \n+${toRupiah(wood)} Kayu\n+${toRupiah(money)} Money`)
}
handler.help = ["nebang"]
handler.tags = ["rpg"]
handler.command = /^(nebang)/i
handler.register = true
handler.group = true
handler.rpg = true
handler.energy = 5
export default handler
