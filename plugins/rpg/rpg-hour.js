import { msToDuration, scaleReward } from "../../lib/func.js"
import { getCooldown } from "../../lib/rpgCooldown.js"
import fs from "fs"

const rewards = {
  exp: 19,
  money: 99,
}

const baseCooldown = 3600000

let handler = async (m, { senderKey, conn }) => {
  let user = global.db.data.users[senderKey]
  const cooldown = getCooldown(baseCooldown, user)
  const timers = cooldown - (Date.now() - user.lastclaim)
  if (Date.now() - user.lastclaim < cooldown) return m.reply(`You have already claimed this daily claim!, wait for *${msToDuration(timers)}*`)
  let text = ""
  for (let reward of Object.keys(rewards)) {
    if (!(reward in user)) continue
    let scaled = scaleReward(rewards[reward], user.level)
    user[reward] += scaled
    text += `*+${scaled}* ${global.rpg.emoticon(reward)}${reward}\n`
  }
  conn.adReply(m.chat, "*──────『 HOUR 』──────* \n\n" + text.trim(), "H O U R", "", fs.readFileSync("./media/rpg_daily.jpg"), global.config.website, m)
  user.lastclaim = Date.now()
}
handler.help = ["hourclaim"]
handler.tags = ["xp"]
handler.command = /^(hourclaim|hour)$/i
handler.register = true
handler.group = true
handler.cooldown = baseCooldown
handler.rpg = true
export default handler
