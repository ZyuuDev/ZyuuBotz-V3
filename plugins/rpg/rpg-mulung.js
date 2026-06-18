import { msToDuration, toRupiah, scaleReward } from "../../lib/func.js"
import { getCooldown } from "../../lib/rpgCooldown.js"
import fs from "fs"

let handler = async (m, { senderKey, conn }) => {
  let user = global.db.data.users[senderKey]
  const cooldown = getCooldown(1800000, user)
  let time = user.lastmulung + cooldown

  if (new Date() - user.lastmulung < cooldown) return m.reply(`Anda sudah lelah untuk mulung\nTunggu selama ${msToDuration(time - new Date())} lagi`)

  let botol = scaleReward(Math.floor(Math.random() * 1000), user.level)
  let kaleng = scaleReward(Math.floor(Math.random() * 1000), user.level)
  let kardus = scaleReward(Math.floor(Math.random() * 1000), user.level)
  let gelas = scaleReward(Math.floor(Math.random() * 1000), user.level)
  let plastik = scaleReward(Math.floor(Math.random() * 1000), user.level)

  user.botol += botol * 1
  user.kaleng += kaleng * 1
  user.kardus += kardus * 1
  user.gelas += gelas * 1
  user.plastik += plastik * 1
  user.lastmulung = new Date() * 1

  conn.adReply(m.chat, `Selamat kamu mendapatkan : \n+${toRupiah(botol)} Botol\n+${toRupiah(kaleng)} Kaleng\n+${toRupiah(kardus)} Kardus\n+${toRupiah(gelas)} Gelas\n+${toRupiah(plastik)} Plastik`, "M U L U N G", "", fs.readFileSync("./media/rpg_work.jpg"), global.config.website, m)
}
handler.help = ["mulung"]
handler.tags = ["rpg"]
handler.command = /^(mulung)$/i
handler.register = true
handler.group = true
handler.rpg = true
handler.energy = 5
export default handler
