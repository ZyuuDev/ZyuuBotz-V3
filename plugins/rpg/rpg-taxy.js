import { msToDuration, toRupiah, scaleReward } from "../../lib/func.js"

let handler = async (m, { senderKey, conn }) => {
  let user = global.db.data.users[senderKey]
  let __timers = new Date() - (user.lasttaxy || 0)
  let _timers = 3600000 - __timers
  let timers = msToDuration(_timers)
  let name = await conn.getName(senderKey)

  if (new Date() - (user.lasttaxy || 0) > 3600000) {
    let baseUang = scaleReward(Math.floor(Math.random() * 250000) + 80000, user.level)
    let baseExp = scaleReward(Math.floor(Math.random() * 4000) + 1500, user.level)

    let roleMultiplier = 1 + (user.roleBonus || 0) / 100
    let rbrb1 = Math.floor(baseUang * roleMultiplier)
    let rbrb2 = Math.floor(baseExp * roleMultiplier)

    let eventChance = Math.random()
    let eventMsg = "🚕 *PERJALANAN NORMAL*\nKamu nganter penumpang keliling sudiman dan dapet argo lumayan."

    if (eventChance < 0.2) {
      rbrb1 = Math.floor(rbrb1 * 0.4)
      eventMsg = "⚠️ *DIPALAK PREMAN!*\nMasuk gang senggol, kamu dicegat preman kampung dan argonya dirampas sebagian."
    } else if (eventChance > 0.8) {
      rbrb1 = Math.floor(rbrb1 * 2)
      eventMsg = "✨ *TIP EKSEKUTIF!*\nNganterin CEO telat meeting, dia langsung lempar segepok dolar ke kamu sebagai tanda terima kasih!"
    }

    user.money += rbrb1
    user.exp += rbrb2
    user.taxy = (user.taxy || 0) + 1
    user.lasttaxy = new Date() * 1

    let hsl = `${eventMsg}\n\n*—[ Hasil Taxy ${name} ]—*\n➕ 💹 Uang = [ ${toRupiah(rbrb1)} ] _(+${user.roleBonus || 0}% Pangkat)_\n➕ ✨ Exp = [ ${toRupiah(rbrb2)} ]\n➕ 😍 Total Order Selesai = ${toRupiah(user.taxy)}`

    m.reply("🚕 Tiiiinnn! Menjemput penumpang gelap di pinggir jalan...")
    setTimeout(() => {
      m.reply(hsl)
    }, 4000)
  } else m.reply(`Kamu lelah narik taxy hari ini cuy! Silahkan istirahat ngopi selama ${timers}, untuk narik taxy kembali.`)
}
handler.help = ["taxy"]
handler.tags = ["rpg"]
handler.command = /^(taxy)$/i
handler.register = true
handler.group = true
handler.level = 10
handler.rpg = true
handler.energy = 5
export default handler
