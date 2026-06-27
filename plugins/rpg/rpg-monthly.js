import { toRupiah, msToDuration, scaleReward } from "../../lib/func.js"
import { getCooldown } from "../../lib/rpgCooldown.js"
import fs from "fs"

const rewards = {
  exp: 50000,
  money: 49999,
  potion: 10,
  mythic: 3,
  legendary: 1,
  limit: 20,
}

const baseCooldown = 2592000000

let handler = async (m, { senderKey, conn }) => {
  let user = global.db.data.users[senderKey]
  const cooldown = getCooldown(baseCooldown, user)
  const timers = cooldown - (Date.now() - user.lastmonthly)

  // Actually checking previous condition string match logic from global lib
  if (Date.now() - user.lastmonthly < cooldown)
    return m.reply(
      `You've already claimed *monthly rewards*, please wait till cooldown finish.
⏱️ ${msToDuration(timers)}`.trim(),
    )

  let text = ""
  for (let reward of Object.keys(rewards))
    if (reward in user) {
      let scaled = reward === "mythic" || reward === "legendary" || reward === "limit" || reward === "potion" ? rewards[reward] : scaleReward(rewards[reward], user.level)
      user[reward] += scaled
      text += `➠ ${global.rpg.emoticon(reward)} ${reward}: ${toRupiah(scaled)}\n`
    }

  if (Math.random() < 0.15) {
    user.pet = (user.pet || 0) + 1
    text += `\n🎉 *JACKPOT MONTHLY!* 🎉\nPemerintah memberikan bonus 1x 🐾 Pet Box spesial untuk penunggu setiia bulan ini!`
  }

  conn.adReply(m.chat, `Monthly Reward Received :\n\n${text}`.trim(), "M O N T H L Y", "", fs.readFileSync("./media/rpg_daily.jpg"), global.config.website, m)
  user.lastmonthly = Date.now()
}
handler.help = ["monthly"]
handler.tags = ["rpg"]
handler.command = /^(monthly)$/i
handler.register = true
handler.group = true
handler.cooldown = baseCooldown
handler.rpg = true
export default handler
