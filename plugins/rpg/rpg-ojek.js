import { msToDuration, toRupiah, scaleReward } from "../../lib/func.js"

let handler = async (m, { senderKey, conn }) => {
  let user = global.db.data.users[senderKey]
  let __timers = new Date() - user.lastmisi
  let _timers = 3600000 - __timers
  let order = isNaN(user.ojek) ? (user.ojek = 0) : user.ojek
  let timers = msToDuration(_timers)
  let name = await conn.getName(senderKey)
  let id = senderKey
  let kerja = "ojek"
  conn.misi = conn.misi ? conn.misi : {}
  if (id in conn.misi) return conn.reply(m.chat, `Selesaikan misi ${conn.misi[id][0]} terlebih dahulu`, m)
  if (new Date() - user.lastmisi > 3600000) {
    let randomaku4 = Math.floor(Math.random() * 10)
    let randomaku5 = Math.floor(Math.random() * 10)

    let rbrb4 = scaleReward(randomaku4 * 100000, user.level)
    let rbrb5 = scaleReward(randomaku5 * 1000, user.level)

    var hsl = `
*—[ Hasil Ngojek ${name} ]—*
➕ 💹 Uang = [ ${toRupiah(rbrb4)} ]
➕ ✨ Exp = [ ${toRupiah(rbrb5)} ]
➕ 😍 Order Selesai = +1
➕ 📥Total Order Sebelumnya : ${toRupiah(order)}
`.trim()

    user.money += rbrb4
    user.exp += rbrb5
    user.ojek += 1

    setTimeout(() => {
      m.reply("🔍 Mencari pelanggan...")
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
handler.help = ["ojek"]
handler.tags = ["rpg"]
handler.command = /^(ojek|grab|gojek)$/i
handler.level = 10
handler.register = true
handler.group = true
handler.rpg = true
handler.energy = 5
export default handler
