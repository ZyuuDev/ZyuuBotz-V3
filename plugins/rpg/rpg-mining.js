import { toRupiah, msToDuration, scaleReward } from "../../lib/func.js"
import { getCooldown } from "../../lib/rpgCooldown.js"

const baseCooldown = 300000

let handler = async (m, { senderKey, conn, usedPrefix }) => {
  let user = global.db.data.users[senderKey]
  const cooldown = getCooldown(baseCooldown, user)
  let timers = cooldown - (new Date() - user.lastmining)

  if (user.health < 80) return m.reply(`Darahmu sekarat! Sembuhkan jadi 80 HP di healer sebelum masuk ke area tambang!`.trim())
  if (user.pickaxe == 0) return m.reply("Mau mining tangannya kosong? Beli pickaxe dulu sana di shop!")
  if (new Date() - user.lastmining <= cooldown) return m.reply(`Paru-parumu masih sesak debu tambang!, silahkan tunggu *${msToDuration(timers)}* rehat dulu.`)

  const rewards = reward(user, user.level)
  let eventMsg = "Kamu memecah bebatuan tebing perlahan demi serpihan mineral."
  let r = Math.random()

  if (r < 0.15) {
    eventMsg = "⚠️ *GUA RUNTUH!* Salah ngancurin pilar penahan! Lu ketimpa reruntuhan batu. Penambang menyelamatkan lu tapi Health berkurang -80 darurat!"
    user.health -= 80
    if (user.health < 0) user.health = 0
  } else if (r > 0.85) {
    user.diamond = (user.diamond || 0) + 5
    eventMsg = "✨ *URAT DIAMOND KETEMU!* Hoki maksimal! Linggis lo mantul dari cahaya biru. Lu dapet tebusan berharga tambahan +5 Diamond mentah!"
  }

  let text = `${eventMsg}\n\n*PENGORBANAN ALAT:*`
  for (const lost in rewards.lost)
    if (user[lost]) {
      const total = rewards.lost[lost].getRandom()
      user[lost] -= total * 1
      if (total) text += `\n*${global.rpg.emoticon(lost)}${lost}:* -${toRupiah(total)}`
    }

  text += "\n\n*KAMU MENDAPATKAN:*"
  for (const rewardItem in rewards.reward)
    if (rewardItem in user) {
      const total = rewards.reward[rewardItem].getRandom()
      user[rewardItem] += total * 1
      if (total) text += `\n*${global.rpg.emoticon(rewardItem)}${rewardItem}:* +${toRupiah(total)}`
    }

  m.reply("⛏️ Tok! Tok! Tok! Menghancurkan batu gunung...")
  setTimeout(() => m.reply(text.trim()), 3000)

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
