import { msToDuration, toRupiah, scaleReward } from "../../lib/func.js"

let handler = async (m, { senderKey, conn }) => {
  let user = global.db.data.users[senderKey]
  let __timers = new Date() - (user.lastojek || 0)
  let _timers = 3600000 - __timers
  let order = isNaN(user.ojek) ? (user.ojek = 0) : user.ojek
  let timers = msToDuration(_timers)
  let name = await conn.getName(senderKey)

  if (new Date() - (user.lastojek || 0) > 3600000) {
    let rbrb4 = scaleReward(Math.floor(Math.random() * 150000) + 50000, user.level)
    let rbrb5 = scaleReward(Math.floor(Math.random() * 5000) + 1000, user.level)

    let eventChance = Math.random()
    let eventMsg = "Mendapat pelanggan ojek standar. Lancar sampai tujuan."

    if (eventChance < 0.2) {
      rbrb4 = Math.floor(rbrb4 * 0.5)
      eventMsg = "⚠️ *SIAL!* Ban motormu bocor kena paku panjang di tengah jalan. Sebagian bayaran ojek terpaksa dipakai untuk tambal ban darurat."
    } else if (eventChance > 0.8) {
      rbrb4 = Math.floor(rbrb4 * 2)
      eventMsg = "✨ *HOKI PARAH!* Pelanggannya nyasar bule yang ngerti gojek dan ngasih tip dalam jumlah besar banget!"
    }

    user.money += rbrb4
    user.exp += rbrb5
    user.ojek += 1
    user.lastojek = new Date() * 1

    let hsl = `*—[ Hasil Ngojek ${name} ]—*\n${eventMsg}\n\n➕ 💹 Uang = [ ${toRupiah(rbrb4)} ]\n➕ ✨ Exp = [ ${toRupiah(rbrb5)} ]\n➕ 😍 Total Ngojek Selesai = ${toRupiah(user.ojek)}`

    m.reply("🛵 *Ngeeeng...* Menerima pesanan dan mengantar pelanggan...")
    setTimeout(() => {
      m.reply(hsl)
    }, 4000)
  } else {
    m.reply(`Motormu overheat! Silahkan dinginkan mesin selama ${timers}, untuk ngojek kembali`)
  }
}
handler.help = ["ojek"]
handler.tags = ["rpg"]
handler.command = /^(ojek|grab|gojek)$/i
handler.level = 10
handler.register = true
handler.group = true
handler.rpg = true
handler.energy = 5
export default handler
