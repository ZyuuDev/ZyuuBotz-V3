import { toRupiah, msToDuration, scaleReward } from "../../lib/func.js"
import { getCooldown } from "../../lib/rpgCooldown.js"

const rewards = {
  exp: 15000,
  money: 35999,
  potion: 9,
  limit: 10,
}

const baseCooldown = 604800000

let handler = async (m, { senderKey, conn, usedPrefix }) => {
  let user = global.db.data.users[senderKey]
  const cooldown = getCooldown(baseCooldown, user)
  const timers = cooldown - (new Date() - user.lastweekly)
  if (Date.now() - user.lastweekly < cooldown) return m.reply(`You've already claimed *weekly rewards*, please wait till cooldown finish.\n\n⏱️ ${msToDuration(timers)}`.trim())

  let text = ""
  for (let reward of Object.keys(rewards)) {
    if (!(reward in user)) continue
    let scaled = scaleReward(rewards[reward], user.level)
    user[reward] += scaled
    text += `*+${toRupiah(scaled)}* ${global.rpg.emoticon(reward)}${reward}\n`
  }

  if (Math.random() < 0.1) {
    user.mythic = (user.mythic || 0) + 1
    text += `\n🎉 *JACKPOT WEEKLY!* 🎉\nSatu crate misterius terjatuh... Kamu mendapatkan 1x 📦 Mythic Crate!`
  }

  conn.reply(m.chat, "*––––––『 WEEKLY 』––––––*\n\n" + text.trim(), null, m)
  user.lastweekly = Date.now()
}
handler.help = ["weekly"]
handler.tags = ["rpg"]
handler.command = /^(weekly)$/i
handler.register = true
handler.group = true
handler.cooldown = baseCooldown
handler.rpg = true
export default handler
