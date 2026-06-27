import { msToDuration, scaleReward } from "../../lib/func.js"
import { getCooldown } from "../../lib/rpgCooldown.js"
import fs from "fs"

const rewards = {
  exp: 100,
  money: 5000,
}

const baseCooldown = 3600000 // 1 hour

let handler = async (m, { senderKey, conn }) => {
  let user = global.db.data.users[senderKey]
  const cooldown = getCooldown(baseCooldown, user)
  const timePassed = new Date() - (user.lasthour || 0)

  if (timePassed < cooldown) {
    return m.reply(`Udah ngeclaim hour barusan! Gatel banget tangannya.\nSabar ⏲️ ${msToDuration(cooldown - timePassed)} lagi.`)
  }

  let text = ""
  for (let reward of Object.keys(rewards)) {
    if (!(reward in user)) continue
    let scaled = scaleReward(rewards[reward], user.level)
    user[reward] += scaled
    text += `*+${scaled}* ${global.rpg.emoticon(reward)} ${reward.toUpperCase()}\n`
  }

  conn.adReply(m.chat, "*──────『 UPK UPAH JAM 』──────* \n\nJatah per jam lu masuk:\n" + text.trim(), "H O U R  C L A I M", "", fs.readFileSync("./media/rpg_daily.jpg"), global.config.website, m)
  user.lasthour = new Date() * 1
}

handler.help = ["hourclaim"]
handler.tags = ["xp"]
handler.command = /^(hourclaim|hour)$/i
handler.register = true
handler.group = true
handler.rpg = true
export default handler
