import { msToDuration, toRupiah, scaleReward } from "../../lib/func.js"
import { getCooldown } from "../../lib/rpgCooldown.js"
import fs from "fs"

let handler = async (m, { senderKey, conn }) => {
  let user = global.db.data.users[senderKey]
  const cooldown = getCooldown(86400000, user)
  let timePassed = new Date() - (user.lastbonus || 0)

  if (timePassed < cooldown) return m.reply(`Sabar dong ah, uang kaget dari pemerintah cuma cair sehari sekali!\nTunggu nge-refresh ⏲️ ${msToDuration(cooldown - timePassed)} lagi.`)

  let money = scaleReward(Math.floor(Math.random() * 500000) + 100000, user.level)
  user.money += money
  user.lastbonus = new Date() * 1

  let msg = `🎉 *REWARD HARIAN CAIR!* \nSelamat lo dapet subsidi silang: \n💰 *+${toRupiah(money)} Money*`

  let r = Math.random()
  if (r < 0.1) {
    user.mythic = (user.mythic || 0) + 1
    msg += `\n📦 *JACKPOT:* Dapet bonus 1 Mythic Crate!`
  } else if (r > 0.9) {
    user.pet = (user.pet || 0) + 2
    msg += `\n🎟️ *JACKPOT:* Dapet bonus 2 Pet Token!`
  } else if (r > 0.4 && r < 0.5) {
    user.diamond = (user.diamond || 0) + 5
    msg += `\n💎 *JACKPOT:* Nemu 5 Diamond murni di pinggir jalan!`
  }

  conn.adReply(m.chat, msg, "B O N U S", "", fs.readFileSync("./media/rpg_daily.jpg"), global.config.website, m)
}
handler.help = ["bonus"]
handler.tags = ["rpg", "premium"]
handler.command = /^(bonus)$/i
handler.register = true
handler.group = true
handler.premium = true
handler.rpg = true
export default handler
