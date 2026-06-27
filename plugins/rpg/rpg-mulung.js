import { msToDuration, toRupiah, scaleReward } from "../../lib/func.js"
import { getCooldown } from "../../lib/rpgCooldown.js"

let handler = async (m, { senderKey, conn }) => {
  let user = global.db.data.users[senderKey]
  const cooldown = getCooldown(1800000, user)
  if (new Date() - (user.lastmulung || 0) < cooldown) return m.reply(`Aduh bang tulang encok abis mulung. Tunggu selama ${msToDuration(cooldown - (new Date() - user.lastmulung))} lagi buat lanjut jalan.`)

  let botol = scaleReward(Math.floor(Math.random() * 1000), user.level)
  let kaleng = scaleReward(Math.floor(Math.random() * 1000), user.level)
  let kardus = scaleReward(Math.floor(Math.random() * 1000), user.level)
  let gelas = scaleReward(Math.floor(Math.random() * 1000), user.level)
  let plastik = scaleReward(Math.floor(Math.random() * 1000), user.level)

  let eventMsg = "🕵️ Hari normal ngubek-ngubek tong sampah pinggir kota."
  let r = Math.random()
  if (r < 0.2) {
    eventMsg = "⚠️ *DIGIGIT ANJING LIAR!* Lari dikejar anjing sampai jatoh, darah ngurang -30."
    user.health -= 30
    if (user.health < 0) user.health = 0
    botol = Math.floor(botol / 2)
    kaleng = Math.floor(kaleng / 2)
  } else if (r > 0.8) {
    let uangBonus = scaleReward(50000, user.level)
    user.money += uangBonus
    eventMsg = `✨ *NEMU DOMPET BOS!* Pas asik mulung, ngeliat dompet tebel di dalem got. Dapet uang tambahan sebesar ${toRupiah(uangBonus)}!`
  }

  user.botol = (user.botol || 0) + botol
  user.kaleng = (user.kaleng || 0) + kaleng
  user.kardus = (user.kardus || 0) + kardus
  user.gelas = (user.gelas || 0) + gelas
  user.plastik = (user.plastik || 0) + plastik
  user.lastmulung = new Date() * 1

  let hsl = `${eventMsg}\n\n*—[ Hasil Karung Buluk ]—*\n+${toRupiah(botol)} Botol\n+${toRupiah(kaleng)} Kaleng\n+${toRupiah(kardus)} Kardus\n+${toRupiah(gelas)} Gelas\n+${toRupiah(plastik)} Plastik`

  m.reply("🚶 Sedang berjalan menyusuri trotoar nyari rongsokan...")
  setTimeout(() => m.reply(hsl), 3000)
}
handler.help = ["mulung"]
handler.tags = ["rpg"]
handler.command = /^(mulung)$/i
handler.register = true
handler.group = true
handler.rpg = true
handler.energy = 5
export default handler
