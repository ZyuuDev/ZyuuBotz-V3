import { msToDuration, toRupiah } from "../../lib/func.js"
import { getCooldown } from "../../lib/rpgCooldown.js"

let handler = async (m, { senderKey }) => {
  let user = global.db.data.users[senderKey]
  const cooldown = getCooldown(86400000, user)
  let time = user.lastbonus + cooldown

  if (new Date() - user.lastbonus < cooldown) return m.reply(`Kamu Sudah Ambil Bonus Hari Ini\nTunggu selama ${msToDuration(time - new Date())} lagi`)

  let money = Math.floor(Math.random() * 50000000)
  user.money += money * 1
  user.lastbonus = new Date() * 1

  m.reply(`Selamat Kamu Mendapatkan Bonus : \n*+${toRupiah(money)} Money* ${global.rpg.emoticon("money")}`)
}
handler.help = ["bonus"]
handler.tags = ["rpg", "premium"]
handler.command = /^(bonus)$/i

handler.register = true
handler.group = true
handler.premium = true
handler.rpg = true

export default handler
