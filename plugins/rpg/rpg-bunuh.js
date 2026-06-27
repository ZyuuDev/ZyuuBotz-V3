import { msToDuration, toRupiah } from "../../lib/func.js"

let handler = async (m, { senderKey, conn }) => {
  let user = global.db.data.users[senderKey]
  let __timers = new Date() - (user.lastmisi || 0)
  let _timers = 3600000 - __timers
  let timers = msToDuration(_timers)
  let id = senderKey
  let kerja = "bunuh"

  conn.misi = conn.misi || {}
  if (id in conn.misi) return conn.reply(m.chat, `Selesaikan misi ${conn.misi[id][0]} terlebih dahulu`, m)

  if (new Date() - (user.lastmisi || 0) > 3600000) {
    conn.misi[id] = [
      kerja,
      setTimeout(() => {
        delete conn.misi[id]
      }, 20000),
    ]
    m.reply("🔍 Mengawasi target dari kejauhan... Menyiapkan penyerangan...")

    setTimeout(() => {
      let rand = Math.random()
      let hsl = ""

      if (rand < 0.3) {
        // Gagal / Buron
        let denda = Math.floor(user.money * 0.1)
        if (denda < 100000) denda = 100000
        user.money -= denda
        user.warn += 1
        hsl = `🚨 *MISI GAGAL!*\nTarget melawan dan memanggil polisi! Kamu terluka dan melarikan diri.\n➖ 💹 Uang = -[ ${toRupiah(denda)} ]\n➕ 👮 Pelanggaran +1`
      } else if (rand < 0.6) {
        // Lolos tanpa hasil
        hsl = `💨 *MISI BATAL!*\nTarget menyadari keberadaanmu dan berhasil kabur dengan mobil antipeluru.\nKamu tidak mendapatkan uang/exp.`
      } else {
        // Sukses
        let rbrb4 = Math.floor(Math.random() * 500000) + 100000
        let rbrb5 = Math.floor(Math.random() * 5000) + 1000
        user.money += rbrb4
        user.exp += rbrb5
        user.bunuh += 1
        hsl = `🔪 *MISI BERHASIL!*\nKamu mengeksekusi target dengan rapi layaknya profesional.\n➕ 💹 Uang = [ ${toRupiah(rbrb4)} ]\n➕ ✨ Exp = [ ${toRupiah(rbrb5)} ]\n➕ ☑️ Total Misi Selesai: ${toRupiah(user.bunuh)}`
      }
      m.reply(hsl)
      user.lastmisi = new Date() * 1
    }, 20000)
  } else {
    m.reply(`Silahkan menunggu selama ${timers}, untuk bisa hitman kembali`)
  }
}

handler.help = ["hitman"]
handler.tags = ["rpg"]
handler.command = /^(bunuh|hitman)$/i
handler.register = true
handler.group = true
handler.rpg = true
handler.level = 10
handler.energy = 5
export default handler
