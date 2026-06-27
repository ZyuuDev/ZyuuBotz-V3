import { msToDuration, scaleReward, toRupiah } from "../../lib/func.js"
import { getCooldown } from "../../lib/rpgCooldown.js"
import fs from "fs"

let handler = async (m, { senderKey, conn }) => {
  let user = global.db.data.users[senderKey]
  const cooldown = getCooldown(1800000, user) // 30 menit
  let timeDiff = new Date() - (user.lastparming || 0)

  if (timeDiff < cooldown) {
    return m.reply(`Anda sudah lelah untuk bekerja nebang pohon.\nTunggu selama ${msToDuration(cooldown - timeDiff)} lagi`)
  }

  let wood = scaleReward(Math.floor(Math.random() * 50) + 10, user.level)
  let money = scaleReward(Math.floor(Math.random() * 50000) + 5000, user.level)

  let eventChance = Math.random()
  let eventMsg = "Kamu menebang pohon dengan tekun dan mengumpulkan kayu."

  if (eventChance < 0.1) {
    // Bad event
    wood = Math.floor(wood * 0.5)
    money = Math.floor(money * 0.5)
    eventMsg = "⚠️ *SIAL!* Kapakmu gagangnya patah saat mengenai kayu keras. Pekerjaan menjadi lambat dan hasil tebangan menurun."
  } else if (eventChance > 0.9) {
    // Good event
    wood = Math.floor(wood * 1.5)
    money = Math.floor(money * 1.5)
    user.diamond = (user.diamond || 0) + 1
    eventMsg = "✨ *LUCKY JACKPOT!* Kamu menebang pohon langka dan menemukan sarang harta karun di dalamnya! (+1 Diamond)"
  }

  user.wood += wood
  user.money += money
  user.lastparming = new Date() * 1

  let res = `${eventMsg}\n\n*—[ HASIL NEBANG ]—*\n➕ 🪵 Kayu: ${toRupiah(wood)}\n➕ 💵 Money: ${toRupiah(money)}`

  conn.adReply(m.chat, res, "N E B A N G", "", fs.readFileSync("./media/rpg_work.jpg"), global.config.website, m)
}
handler.help = ["nebang"]
handler.tags = ["rpg"]
handler.command = /^(nebang)/i
handler.register = true
handler.group = true
handler.rpg = true
handler.energy = 5
export default handler
