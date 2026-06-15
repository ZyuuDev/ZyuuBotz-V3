import { msToDuration, toRupiah } from "../../lib/func.js"
import { getCooldown } from "../../lib/rpgCooldown.js"

let handler = async (m, { senderKey }) => {
  let user = global.db.data.users[senderKey]
  const cooldown = getCooldown(1800000, user)
  let time = user.lastmulung + cooldown

  if (new Date() - user.lastmulung < cooldown) return m.reply(`Anda sudah lelah untuk mulung\nTunggu selama ${msToDuration(time - new Date())} lagi`)

  let botol = Math.floor(Math.random() * 1000)
  let kaleng = Math.floor(Math.random() * 1000)
  let kardus = Math.floor(Math.random() * 1000)
  let gelas = Math.floor(Math.random() * 1000)
  let plastik = Math.floor(Math.random() * 1000)

  user.botol += botol * 1
  user.kaleng += kaleng * 1
  user.kardus += kardus * 1
  user.gelas += gelas * 1
  user.plastik += plastik * 1
  user.lastmulung = new Date() * 1

  m.reply(`Selamat kamu mendapatkan : \n+${toRupiah(botol)} Botol\n+${toRupiah(kaleng)} Kaleng\n+${toRupiah(kardus)} Kardus\n+${toRupiah(gelas)} Gelas\n+${toRupiah(plastik)} Plastik`)
}
handler.help = ["mulung"]
handler.tags = ["rpg"]
handler.command = /^(mulung)$/i
handler.register = true
handler.group = true
handler.rpg = true
handler.energy = 5
export default handler
