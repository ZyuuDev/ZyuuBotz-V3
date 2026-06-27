import { toRupiah, msToDuration } from "../../lib/func.js"
import { getCooldown } from "../../lib/rpgCooldown.js"

let handler = async (m, { senderKey, conn }) => {
  let user = global.db.data.users[senderKey]
  const cooldown = getCooldown(3600000, user) // 1 Jam
  const timers = cooldown - (Date.now() - (user.lastnyampah || 0))

  if (Date.now() - (user.lastnyampah || 0) < cooldown) return m.reply(`Mulu gila lu nyampah! Istirahat dulu kocak tungu sampai *${msToDuration(timers)}*`)

  let botol = Math.floor(Math.random() * 50) + 10
  let kardus = Math.floor(Math.random() * 30) + 5
  let kaleng = Math.floor(Math.random() * 20) + 5
  let gelas = Math.floor(Math.random() * 40) + 10
  let plastik = Math.floor(Math.random() * 60) + 20

  user.botol = (user.botol || 0) + botol
  user.kardus = (user.kardus || 0) + kardus
  user.kaleng = (user.kaleng || 0) + kaleng
  user.gelas = (user.gelas || 0) + gelas
  user.plastik = (user.plastik || 0) + plastik

  user.lastnyampah = Date.now()

  let text = `
*Kamu berkeliling di sekitar kota dan mengais tempat sampah...*

*––––––『 HASIL MULUNG 』––––––*
📦 *Kardus* : +${kardus}
🍾 *Botol* : +${botol}
🥫 *Kaleng* : +${kaleng}
🥤 *Gelas* : +${gelas}
🛍️ *Plastik* : +${plastik}

_Seluruh rongsokan sudah masuk ke dalam karungmu. Gunakan .karung untuk melihat value-nya!_
`.trim()
  conn.reply(m.chat, text, null, m)
}
handler.help = ["nyampah", "mulung"]
handler.tags = ["rpg"]
handler.command = /^(nyampah|mulung)$/i
handler.register = true
handler.group = true
handler.rpg = true
export default handler
