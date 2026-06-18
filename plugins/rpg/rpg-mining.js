import { toRupiah, msToDuration, scaleReward } from "../../lib/func.js"
import { getCooldown } from "../../lib/rpgCooldown.js"
import fs from "fs"

const baseCooldown = 300000

let handler = async (m, { senderKey, conn, usedPrefix }) => {
  let user = global.db.data.users[senderKey]
  const cooldown = getCooldown(baseCooldown, user)
  let timers = cooldown - (new Date() - user.lastmining)
  if (user.health < 80) return m.reply(`your health is below 80﹗\nplease heal ❤ first to *mining* again.`.trim())
  if (user.pickaxe == 0) return m.reply("Mau mining ga punya pickaxe 🗿")
  if (new Date() - user.lastmining <= cooldown)
    return m.reply(
      `
You're already mining!!, please wait *🕐${msToDuration(timers)}*
`.trim(),
    )
  const rewards = reward(user, user.level)
  let text = "you've been mining and lost"
  for (const lost in rewards.lost)
    if (user[lost]) {
      const total = rewards.lost[lost].getRandom()
      user[lost] -= total * 1
      if (total) text += `\n*${global.rpg.emoticon(lost)}${lost}:* ${toRupiah(total)}`
    }
  text += "\n\nBut you got"
  for (const rewardItem in rewards.reward)
    if (rewardItem in user) {
      const total = rewards.reward[rewardItem].getRandom()
      user[rewardItem] += total * 1
      if (total) text += `\n*${global.rpg.emoticon(rewardItem)}${rewardItem}:* ${toRupiah(total)}`
    }
  conn.adReply(m.chat, text.trim(), "M I N I N G", "", fs.readFileSync("./media/rpg_mining.jpg"), global.config.website, m)
  user.lastmining = new Date() * 1
}
handler.help = ["mining"]
handler.tags = ["rpg"]
handler.command = /^(mining)$/i
handler.register = true
handler.group = true
handler.rpg = true
export default handler

function reward(user = {}, level = 0) {
  let rewards = {
    reward: {
      exp: scaleReward(1000, level),
      trash: scaleReward(101, level),
      string: scaleReward(25, level),
      rock: scaleReward(30, level),
      iron: scaleReward(25, level),
      emerald: [1, 4, 0, 0, 3],
      common: [10, 40, 82, 100, 3],
      uncommon: [34, 5, 23, 81],
      mythic: [12, 4, 0, 1, 0],
      legendary: [0, 0, 5, 1, 6, 2, 0, 0],
      iron: [0, 0, 0, 1, 0, 0],
      gold: [0, 0, 0, 0, 0, 1, 0],
      diamond: [7, 2, 5, 0, 3, 0, 1, 0],
    },
    lost: {
      health: 40,
      pickaxedurability: 10,
    },
  }
  return rewards
}
