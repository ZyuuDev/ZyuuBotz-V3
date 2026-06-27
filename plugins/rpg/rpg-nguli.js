import { getCooldown } from "../../lib/rpgCooldown.js"
import { msToDuration, scaleReward, toRupiah } from "../../lib/func.js"
import fs from "fs"

let handler = async (m, { senderKey, conn }) => {
  let user = global.db.data.users[senderKey]
  const cooldown = getCooldown(86400000, user)

  if (Date.now() - (user.lastnguli || 0) > cooldown) {
    let limitReward = scaleReward(Math.floor(Math.random() * 10) + 10, user.level) // 10-20 limits
    let moneyReward = scaleReward(Math.floor(Math.random() * 200000) + 50000, user.level)

    let eventChance = Math.random()
    let eventMsg = "Kamu bekerja keras mengangkat semen dan bata seharian penuh."

    if (eventChance < 0.15) {
      moneyReward = Math.floor(moneyReward * 0.5)
      eventMsg = "⚠️ *MANDOR GALAK!* Hasil kerjamu dinilai kurang rapi, jadi gajimu dipotong setengah."
    } else if (eventChance > 0.85) {
      moneyReward = Math.floor(moneyReward * 1.5)
      eventMsg = "✨ *KERJA BAGUS!* Mandor sangat puas dengan kecepatan kerjamu dan memberikan bonus tambahan!"
    }

    user.limit += limitReward
    user.money += moneyReward
    user.lastnguli = Date.now()

    let res = `${eventMsg}\n\n*—[ GAJI NGULI ]—*\n➕ 💵 Money: ${toRupiah(moneyReward)}\n➕ 🎫 Limit: ${limitReward}`
    conn.adReply(m.chat, res, "N G U L I", "", fs.readFileSync("./media/rpg_work.jpg"), global.config.website, m)
  } else {
    let timers = cooldown - (Date.now() - (user.lastnguli || 0))
    m.reply(`[💬] Anda sudah lelah nguli seharian ini. Istirahatlah selama ${msToDuration(timers)} untuk lanjut bekerja besok.`)
  }
}
handler.help = ["nguli"]
handler.tags = ["rpg"]
handler.command = /^(nguli)$/i
handler.register = true
handler.group = true
handler.rpg = true
export default handler
