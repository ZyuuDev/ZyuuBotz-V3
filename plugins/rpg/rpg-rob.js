import { msToDuration, toRupiah, scaleReward } from "../../lib/func.js"
import { getCooldown } from "../../lib/rpgCooldown.js"

let handler = async (m, { senderKey, conn }) => {
  let user = global.db.data.users[senderKey]
  const cooldown = getCooldown(3600000, user)
  let __timers = new Date() - (user.lastrob || 0)
  let _timers = cooldown - __timers
  let timers = msToDuration(_timers)

  if (user.health < 80) return m.reply("Sangat bodoh merampok selagi sakit! Sembuhkan health-mu jadi 80 dulu baru bisa merampok.")

  if (new Date() - (user.lastrob || 0) > cooldown) {
    let baseUang = scaleReward(Math.floor(Math.random() * 400000) + 50000, user.level)
    let baseExp = scaleReward(Math.floor(Math.random() * 3000) + 500, user.level)

    let roleMultiplier = 1 + (user.roleBonus || 0) / 100
    if (user.skill === "thief") roleMultiplier += 0.3 // Add 30% cuan

    let rbrb1 = Math.floor(baseUang * roleMultiplier)
    let rbrb2 = Math.floor(baseExp * roleMultiplier)

    let eventChance = Math.random()
    let eventMsg = "🕵️ *BEBAS HAMBATAN*\nKamu berhasil merampok sebuah brankas rumah kos-kosan."

    if (eventChance < 0.25) {
      rbrb1 = Math.floor(rbrb1 * 0.2)
      user.health -= 50
      eventMsg = "🚨 *TENG TENG TENG!*\nAlarm rumah berbunyi nyaring! Kamu digebukin warga sebelum akhirnya bisa lari terbirit-birit membawa uang sisa."
    } else if (eventChance > 0.8) {
      rbrb1 = Math.floor(rbrb1 * 2)
      user.diamond = (user.diamond || 0) + 1
      eventMsg = "✨ *BRANKAS PEJABAT!*\nGila! Kamu menjebol rumah pialang saham. Duit mengalir deras dan kamu juga dapat 1x Diamond bonus!"
    }

    user.money += rbrb1
    user.exp += rbrb2
    user.health -= 30
    if (user.health < 0) user.health = 0
    user.rob = (user.rob || 0) + 1
    user.lastrob = new Date() * 1

    let thiefText = user.skill === "thief" ? "\n*Skill Maling (+30%)*" : ""
    let hsl = `${eventMsg}\n\n*—[ Hasil Robbery ]—*\n\n➕ 💹 Uang Rampasan = [ ${toRupiah(rbrb1)} ] _(+${user.roleBonus || 0}% Pangkat)_${thiefText}\n➕ ✨ Exp Kriminal = [ ${toRupiah(rbrb2)} ]\n➕ 📦 Total Rob = ${toRupiah(user.rob)}`

    m.reply("🕵️ Memakai topeng hitam... Mengendap-endap mendekati jendela sasaran perampokan...")
    setTimeout(() => {
      m.reply(hsl)
    }, 4000)
  } else m.reply(`Kamu masih dicari-cari aparat kepolisian. Sembunyilah selama ${timers}, baru nge-rob kembali.`)
}
handler.help = ["rob"]
handler.tags = ["rpg"]
handler.command = /^(rob|robery)$/i
handler.register = true
handler.group = true
handler.level = 10
handler.rpg = true
handler.energy = 5
export default handler
