import { msToDuration, toRupiah, scaleReward } from "../../lib/func.js"
import { getCooldown } from "../../lib/rpgCooldown.js"

let handler = async (m, { senderKey, conn, usedPrefix, text }) => {
  let user = db.data.users[senderKey]
  const cooldown = getCooldown(86400000, user) // 1 hari! Dulu seminggu.
  let timePassed = new Date() - (user.lastmaling || 0)
  if (timePassed < cooldown) return m.reply(`Wajah lo udah masuk DPO satpam. Sembunyi lah ⏲️ ${msToDuration(cooldown - timePassed)} lagi.`)

  let money = scaleReward(Math.floor(Math.random() * 50000) + 10000, user.level)
  let exp = scaleReward(Math.floor(Math.random() * 999) + 500, user.level)

  let eventMsg = "Beraksi diam-diam..."
  let r = Math.random()

  if (r < 0.25) {
    eventMsg = "🚨 *WEY ADA MALING!!* Ketahuan ronda malam! Lo digebukin warga, nyawa -40, duit ilang hasil sisa di jalan -15rb."
    user.health -= 40
    if (user.health < 0) user.health = 0
    if (user.money > 15000) user.money -= 15000
    money = Math.floor(money * 0.1) // 10% sisa bawa kabur
  } else if (r > 0.8) {
    eventMsg = "🏦 *GILA KESELIPAN DOMPET BOS!* Lo bobol kamar miliarder, dapet cuan kaget x3 lipat."
    money = money * 3
  } else {
    eventMsg = "🏚️ Nyolong rongsokan doang dr halaman orang. Yah mayan lah buat makan."
    user.kardus = (user.kardus || 0) + 50
  }

  user.money += money
  user.exp += exp
  user.lastmaling = new Date() * 1

  m.reply(`${eventMsg}\n\n*—[ Pendapatan Maling ]—*\n💰 Money: +${toRupiah(money)}\n✨ Exp: +${toRupiah(exp)}`)
}
handler.help = ["maling"]
handler.tags = ["rpg"]
handler.command = /^(maling)/i
handler.register = true
handler.group = true
handler.rpg = true
handler.energy = 5
export default handler
