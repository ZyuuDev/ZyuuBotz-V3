import { msToDuration, toRupiah, scaleReward } from "../../lib/func.js"
import { getCooldown } from "../../lib/rpgCooldown.js"
import fs from "fs"

let handler = async (m, { senderKey, conn }) => {
  let user = global.db.data.users[senderKey]
  const cooldown = getCooldown(86400000, user)
  let time = user.lastbonus + cooldown

  if (new Date() - user.lastbonus < cooldown) return m.reply(`Kamu Sudah Ambil Bonus Hari Ini\nTunggu selama ${msToDuration(time - new Date())} lagi`)

  let money = scaleReward(Math.floor(Math.random() * 50000000), user.level)
  user.money += money * 1
  user.lastbonus = new Date() * 1

  conn.adReply(m.chat, `Selamat Kamu Mendapatkan Bonus : \n*+${toRupiah(money)} Money* ${global.rpg.emoticon("money")}`, "B O N U S", "", fs.readFileSync("./media/rpg_daily.jpg"), global.config.website, m)
}
handler.help = ["bonus"]
handler.tags = ["rpg", "premium"]
handler.command = /^(bonus)$/i

handler.register = true
handler.group = true
handler.premium = true
handler.rpg = true

export default handler
