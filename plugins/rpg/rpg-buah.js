import { toRupiah } from "../../lib/func.js"
import { shopItems } from "./rpg-shop.js"

let handler = async (m, { senderKey }) => {
  let user = global.db.data.users[senderKey]

  let totalPisang = user.pisang || 0
  let totalAnggur = user.anggur || 0
  let totalMangga = user.mangga || 0
  let totalJeruk = user.jeruk || 0
  let totalApel = user.apel || 0

  let hargaBuah = {
    pisang: shopItems.sell.pisang.money,
    anggur: shopItems.sell.anggur.money,
    mangga: shopItems.sell.mangga.money,
    jeruk: shopItems.sell.jeruk.money,
    apel: shopItems.sell.apel.money,
  }

  let estimasiTotal = totalPisang * hargaBuah.pisang + totalAnggur * hargaBuah.anggur + totalMangga * hargaBuah.mangga + totalJeruk * hargaBuah.jeruk + totalApel * hargaBuah.apel

  let text = `
[ *GUDANG BUAH KAMU* ]

${global.rpg.emoticon("pisang")} Pisang: ${toRupiah(totalPisang)}
${global.rpg.emoticon("anggur")} Anggur: ${toRupiah(totalAnggur)}
${global.rpg.emoticon("mangga")} Mangga: ${toRupiah(totalMangga)}
${global.rpg.emoticon("jeruk")} Jeruk: ${toRupiah(totalJeruk)}
${global.rpg.emoticon("apel")} Apel: ${toRupiah(totalApel)}

📈 *Estimasi Total Nilai Jual:* ${toRupiah(estimasiTotal)} Money ${global.rpg.emoticon("money")}

_Ketik .sell <buah> <jumlah> untuk menjual._
_Ketik .eat <buah> <jumlah> untuk panambah energi._
`.trim()
  m.reply(text)
}

handler.menufun = ["buah"]
handler.tagsfun = ["rpg"]
handler.command = /^((list)?(buah|fruits?))$/i
handler.group = true
handler.rpg = true
export default handler
