import { msToDuration, toRupiah, scaleReward } from "../../lib/func.js"
import { getCooldown } from "../../lib/rpgCooldown.js"
import fs from "fs"

let handler = async (m, { senderKey, conn }) => {
  let user = global.db.data.users[senderKey]
  const cooldown = getCooldown(1800000, user)
  let time = user.lastparming + cooldown
  if (new Date() - user.lastparming < cooldown) return m.reply(`Anda sudah lelah untuk bekerja\nTunggu selama ${msToDuration(time - new Date())} lagi`)
  let wood = `${scaleReward(Math.floor(Math.random() * 50), user.level)}`.trim()
  let money = `${scaleReward(Math.floor(Math.random() * 50000), user.level)}`.trim()
  user.wood += wood * 1
  user.money += money * 1
  user.lastparming = new Date() * 1
  conn.adReply(m.chat, `Selamat kamu mendapatkan : \n+${toRupiah(wood)} Kayu\n+${toRupiah(money)} Money`, "N E B A N G", "", fs.readFileSync("./media/rpg_work.jpg"), global.config.website, m)
}
handler.help = ["nebang"]
handler.tags = ["rpg"]
handler.command = /^(nebang)/i
handler.register = true
handler.group = true
handler.rpg = true
handler.energy = 5
export default handler
