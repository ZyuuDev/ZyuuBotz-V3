import { toRupiah } from "../../lib/func.js"
import { hargaPasar as hargaSampah } from "./rpg-pasar.js"

let handler = async (m, { senderKey, conn, usedPrefix }) => {
  let user = global.db.data.users[senderKey]

  let val = (user.botol || 0) * hargaSampah.botol + (user.kardus || 0) * hargaSampah.kardus + (user.kaleng || 0) * hargaSampah.kaleng + (user.gelas || 0) * hargaSampah.gelas + (user.plastik || 0) * hargaSampah.plastik

  let caption = `
乂 *ISI KARUNG PEMULUNG*

❃ _Botol_ : ${toRupiah(user.botol || 0)}
❃ _Kardus_ : ${toRupiah(user.kardus || 0)}
❃ _Kaleng_ : ${toRupiah(user.kaleng || 0)}
❃ _Gelas_ : ${toRupiah(user.gelas || 0)}
❃ _Plastik_ : ${toRupiah(user.plastik || 0)}

💵 *Potensi Jual Rongsokan:* ${toRupiah(val)} Money
_Gunakan command .sell sampah untuk cuan._
 `.trim()
  m.reply(caption)
}

handler.help = ["karung"]
handler.tags = ["rpg"]
handler.command = /^(karung)$/i
handler.register = true
handler.group = true
handler.rpg = true
export default handler
