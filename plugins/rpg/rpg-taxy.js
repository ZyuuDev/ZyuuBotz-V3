import { msToDuration, toRupiah } from "../../lib/func.js"

let handler = async (m, { senderKey, conn }) => {
  let user = global.db.data.users[senderKey]
  let __timers = new Date() - user.lastmisi
  let _timers = 3600000 - __timers
  let order = isNaN(user.taxy) ? (user.taxy = 0) : user.taxy
  let timers = msToDuration(_timers)
  let name = await conn.getName(senderKey)
  let id = senderKey
  let kerja = "taxy"
  conn.misi = conn.misi ? conn.misi : {}
  if (id in conn.misi) return conn.reply(m.chat, `Selesaikan misi ${conn.misi[id][0]} terlebih dahulu`, m)
  if (new Date() - user.lastmisi > 3600000) {
    let randomaku1 = Math.floor(Math.random() * 1000000)
    let randomaku2 = Math.floor(Math.random() * 10000)

    var hsl = `
*—[ Hasil Taxy ${name} ]—*
➕ 💹 Uang = [ ${toRupiah(randomaku1)} ]
➕ ✨ Exp = [ ${toRupiah(randomaku2)} ]
➕ 😍 Order Selesai = +1
➕ 📥Total Order Sebelumnya : ${toRupiah(order)}
`.trim()

    user.money += randomaku1
    user.exp += randomaku2
    user.taxy += 1

    setTimeout(() => {
      m.reply("🔍 Mencari pelanggan.....")
    }, 0)

    conn.misi[id] = [
      kerja,
      setTimeout(() => {
        delete conn.misi[id]
      }, 27000),
    ]

    setTimeout(() => {
      m.reply(hsl)
    }, 27000)

    user.lastmisi = new Date() * 1
  } else m.reply(`Silahkan menunggu selama ${timers}, untuk bisa ${kerja} kembali`)
}
handler.help = ["taxy"]
handler.tags = ["rpg"]
handler.command = /^(taxy)$/i
handler.register = true
handler.group = true
handler.rpg = true
handler.energy = 5
export default handler
