import { msToDuration, toRupiah, scaleReward } from "../../lib/func.js"

let handler = async (m, { senderKey, conn }) => {
  let user = global.db.data.users[senderKey]
  let __timers = new Date() - (user.lastpolisi || 0)
  let _timers = 3600000 - __timers
  let order = isNaN(user.polisi) ? (user.polisi = 0) : user.polisi
  let timers = msToDuration(_timers)
  let name = await conn.getName(senderKey)

  if (new Date() - (user.lastpolisi || 0) > 3600000) {
    let baseUang = scaleReward(Math.floor(Math.random() * 200000) + 50000, user.level)
    let baseExp = scaleReward(Math.floor(Math.random() * 5000) + 1000, user.level)

    let roleMultiplier = 1 + (user.roleBonus || 0) / 100
    let rbrb1 = Math.floor(baseUang * roleMultiplier)
    let rbrb2 = Math.floor(baseExp * roleMultiplier)

    let eventChance = Math.random()
    let eventMsg = "🚓 *PATROLI AMAN*\nSuasana kota terkendali. Kamu mengamankan beberapa pemabuk jalanan."

    if (eventChance < 0.2) {
      rbrb1 = Math.floor(rbrb1 * 0.4)
      eventMsg = "🚨 *ADU TEMBAK DENGAN BANDIT!*\nKamu terkena peluru nyasar dari perampok bank! Uang tunjangan kepolisian habis dipakai biaya rumah sakit."
      user.health -= 30
      if (user.health < 0) user.health = 0
    } else if (eventChance > 0.8) {
      rbrb1 = Math.floor(rbrb1 * 2.5)
      eventMsg = "✨ *KASUS BESAR PECAH!*\nKamu berhasil menangkap gembong narkoba buronan intelijen internasional! Negara memberimu medali dan bonus uang tunai yang sangat besar!"
    }

    user.money += rbrb1
    user.exp += rbrb2
    user.polisi += 1
    user.lastpolisi = new Date() * 1

    let hsl = `${eventMsg}\n\n*—[ Hasil Patroli ${name} ]—*\n➕ 💹 Uang = [ ${toRupiah(rbrb1)} ] _(+${user.roleBonus || 0}% Pangkat)_\n➕ ✨ Exp = [ ${toRupiah(rbrb2)} ]\n➕ 😍 Total Tangkapan = ${toRupiah(user.polisi)}`

    m.reply("🚓 *Menyalakan sirine...* Sedang berpatroli keliling kota untuk mencari pelanggar hukum...")
    setTimeout(() => {
      m.reply(hsl)
    }, 4000)
  } else m.reply(`Shift mu sudah selesai, Ndan! Silahkan istirahat selama ${timers} sebelum patroli kembali.`)
}
handler.help = ["polisi"]
handler.tags = ["rpg"]
handler.command = /^(polisi)$/i
handler.register = true
handler.group = true
handler.level = 10
handler.rpg = true
handler.energy = 5
export default handler
