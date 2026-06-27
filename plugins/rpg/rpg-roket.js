import { msToDuration, toRupiah, scaleReward } from "../../lib/func.js"

let handler = async (m, { senderKey, conn }) => {
  let user = global.db.data.users[senderKey]
  let __timers = new Date() - (user.lastroket || 0)
  let _timers = 3600000 - __timers
  let timers = msToDuration(_timers)
  let name = await conn.getName(senderKey)

  if (user.health < 80) return m.reply(`Anda sangat kritis, persiapkan minimal 80 health sebelum meluncur terbang ke luar angkasa!`)

  if (new Date() - (user.lastroket || 0) > 3600000) {
    let baseUang = scaleReward(Math.floor(Math.random() * 300000) + 100000, user.level)
    let baseExp = scaleReward(Math.floor(Math.random() * 5000) + 2000, user.level)

    let roleMultiplier = 1 + (user.roleBonus || 0) / 100
    let rbrb1 = Math.floor(baseUang * roleMultiplier)
    let rbrb2 = Math.floor(baseExp * roleMultiplier)

    let eventChance = Math.random()
    let eventMsg = "🚀 *PENDARATAN MULUS*\nKamu menyelesaikan observasi orbit bumi dan turun dengan selamat."

    if (eventChance < 0.25) {
      rbrb1 = Math.floor(rbrb1 * 0.3)
      eventMsg = "☄️ *TERKENA HUJAN METEOR!*\nPesawatmu tergores serpihan komet. Kamu mendarat darurat dan NASA menangguhkan upah lelahmu untuk perbaikan."
      user.health -= 50
    } else if (eventChance > 0.8) {
      rbrb1 = Math.floor(rbrb1 * 2.5)
      user.diamond = (user.diamond || 0) + 2
      eventMsg = "✨ *PENEMUAN LUAR ANGKASA!*\nKamu menemukan sisa asteroid dari berlian jatuh (+2 Diamond)! Semua lembaga astronomi berebutan membelinya darimu!"
    }

    user.money += rbrb1
    user.exp += rbrb2
    user.roket = (user.roket || 0) + 1
    user.health -= 30
    if (user.health < 0) user.health = 0
    user.lastroket = new Date() * 1

    let hsl = `${eventMsg}\n\n*—[ Laporan Ekspedisi Luar Angkasa ]—*\n➕ 💹 Penjualan Data/Batu = [ ${toRupiah(rbrb1)} ] _(+${user.roleBonus || 0}% Pangkat)_\n➕ ✨ Exp Astromoni = [ ${toRupiah(rbrb2)} ]\n➕ 🚀 Total Penerbangan = ${toRupiah(user.roket)}`

    m.reply("Liftoff! 🚀 Memulai penerbangan dengan roket menembus lapisan ozon...")
    setTimeout(() => {
      m.reply(hsl)
    }, 4000)
  } else m.reply(`Bahan bakar belum diisi ulang. Silahkan menunggu selama ${timers}, untuk terbang ke bulan kembali.`)
}
handler.help = ["roket"]
handler.tags = ["rpg"]
handler.command = /^(roket|ngroket|groket|jadiroket)$/i
handler.register = true
handler.group = true
handler.level = 10
handler.rpg = true
handler.energy = 5
export default handler
