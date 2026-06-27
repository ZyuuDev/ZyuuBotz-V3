import { scaleReward, msToDuration } from "../../lib/func.js"
import { getCooldown } from "../../lib/rpgCooldown.js"
import fs from "fs"

let handler = async (m, { senderKey, conn }) => {
  let user = global.db.data.users[senderKey]
  const cooldown = getCooldown(2700000, user) // 45 menit (asalnya 2700000 = 45m)

  let timePassed = new Date() - (user.lastgajian || 0)
  if (timePassed < cooldown) return m.reply(`Astaga lu udh gajian harian.\nTunggu timer resrt ⏲️ ${msToDuration(cooldown - timePassed)} lagi bray!`)

  let gajian = scaleReward(50000, user.level)
  let exp = scaleReward(100, user.level)

  user.money += gajian
  user.exp += exp
  user.lastgajian = new Date() * 1

  conn.adReply(m.chat, `Panggilan Bos! Nih jatah **GAJIAN** ulat bulu lu hari ini:\n\n💰 Money: +${gajian.toLocaleString("id-ID")}\n✨ Exp: +${exp}`, "G A J I A N", "", fs.readFileSync("./media/rpg_work.jpg"), global.config.website, m)
}
handler.help = ["gajian"]
handler.tags = ["rpg"]
handler.command = /^(gaji|gajian)$/i
handler.register = true
handler.group = true
handler.rpg = true
export default handler
