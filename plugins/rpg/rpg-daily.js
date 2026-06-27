import { toRupiah, msToDuration, scaleReward } from "../../lib/func.js"
import { getCooldown } from "../../lib/rpgCooldown.js"
import fs from "fs"

const rewards = {
  exp: 9999,
  money: 4999,
  potion: 5,
  limit: 5,
}

const baseCooldown = 79200000

let handler = async (m, { senderKey, conn }) => {
  let user = global.db.data.users[senderKey]
  const cooldown = getCooldown(baseCooldown, user)
  const timers = cooldown - (Date.now() - user.lastclaim)
  if (Date.now() - user.lastclaim < cooldown)
    return m.reply(
      `You've already claimed *daily rewards*, please wait till cooldown finish.
⏱️ ${msToDuration(timers)}`.trim(),
    )

  let text = ""
  for (let reward of Object.keys(rewards)) {
    if (!(reward in user)) continue
    let scaled = scaleReward(rewards[reward], user.level)
    user[reward] += scaled
    text += `➠ ${global.rpg.emoticon(reward)} ${reward}: ${toRupiah(scaled)}\n`
  }

  if (Math.random() < 0.05) {
    user.diamond = (user.diamond || 0) + 1
    text += `*\n🎉 JACKPOT CLAIM! 🎉*\nKamu beruntung dan mendapatkan 1x 💎 Diamond!`
  }

  conn.adReply(m.chat, `Daily reward received :\n\n${text}`.trim(), "D A I L Y", "", fs.readFileSync("./media/rpg_daily.jpg"), global.config.website, m)
  user.lastclaim = Date.now()
}
handler.help = ["claim", "daily"]
handler.tags = ["rpg"]
handler.command = /^(daily|claim)$/i

handler.register = true
handler.group = true
handler.rpg = true
handler.cooldown = baseCooldown
export default handler
