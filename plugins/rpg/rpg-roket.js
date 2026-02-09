import { msToDuration, toRupiah } from "../../lib/func.js"

let handler = async (m, { senderKey, conn, usedPrefix }) => {
  let __timers = new Date() - global.db.data.users[senderKey].lastmisi
  let _timers = 3600000 - __timers
  let user = global.db.data.users[senderKey]
  let order = isNaN(user.roket) ? (user.roket = 1) : user.roket
  let timers = msToDuration(_timers)
  let name = user.registered ? user.name : conn.getName(senderKey)
  let id = senderKey
  let kerja = "roket"
  conn.misi = conn.misi ? conn.misi : {}
  if (id in conn.misi) return conn.reply(m.chat, `Selesaikan misi ${conn.misi[id][0]} terlebih dahulu`, m)
  if (user.health < 80) return m.reply(`Anda harus memiliki minimal 80 health`)
  if (new Date() - global.db.data.users[senderKey].lastmisi > 3600000) {
    let ngerok4 = Math.floor(Math.random() * 10)
    let ngerok5 = Math.floor(Math.random() * 10)

    let ngrk4 = ngerok4 * 100000
    let ngrk5 = ngerok5 * 1000

    let hsl = `
*—[ Hasil Ngroket ${name} ]—*
➕ 💹 Uang = [ ${toRupiah(ngrk4)} ]
➕ ✨ Exp = [ ${toRupiah(ngrk5)} ]
➕ 😍 Mendarat Selesai = +1
➕ 📥Total Mendarat Sebelumnya : ${toRupiah(order)}
`.trim()

    user.money += ngrk4
    user.exp += ngrk5
    user.roket += 1
    user.health -= 80

    setTimeout(() => {
      conn.reply(m.chat, `🔍 ${name} memulai penerbangan...`, m)
    }, 0)

    conn.misi[id] = [
      kerja,
      setTimeout(() => {
        delete conn.misi[id]
      }, 27000),
    ]

    setTimeout(() => {
      conn.reply(m.chat, hsl, m)
    }, 27000)

    user.lastmisi = new Date() * 1
  } else m.reply(`Silahkan menunggu selama ${timers}, untuk bisa ${kerja} kembali`)
}
handler.help = ["roket"]
handler.tags = ["rpg"]
handler.command = /^(roket|ngroket|groket|jadiroket)$/i
handler.register = true
handler.group = true
handler.rpg = true
handler.level = 10
handler.energy = 5
export default handler
