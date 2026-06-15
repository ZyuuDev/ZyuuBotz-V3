import { toRupiah, msToDuration } from "../../lib/func.js"
import { getCooldown } from "../../lib/rpgCooldown.js"

const rewards = {
  exp: 9999,
  money: 4999,
  potion: 5,
  limit: 5,
}

const baseCooldown = 79200000

let handler = async (m, { senderKey }) => {
  let user = global.db.data.users[senderKey]
  const cooldown = getCooldown(baseCooldown, user)
  const timers = cooldown - (Date.now() - user.lastclaim)
  if (Date.now() - user.lastclaim < cooldown)
    return m.reply(
      `You've already claimed *today rewards*, please wait till cooldown finish.

⏱️ ${msToDuration(timers)}`.trim(),
    )
  let text = ""
  for (let reward of Object.keys(rewards)) {
    if (!(reward in user)) continue
    user[reward] += rewards[reward]
    text += `➠ ${global.rpg.emoticon(reward)} ${reward}: ${toRupiah(rewards[reward])}\n`
  }
  m.reply(
    `🔖 Daily reward received :

${text}`.trim(),
  )
  user.lastclaim = Date.now()
}
handler.help = ["claim"]
handler.tags = ["xp"]
handler.command = /^(daily|claim)$/i

handler.register = true
handler.group = true
handler.rpg = true
handler.cooldown = baseCooldown
export default handler
