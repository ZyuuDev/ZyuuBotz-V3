import { msToDuration, toRupiah } from "../../lib/func.js"
import { getCooldown } from "../../lib/rpgCooldown.js"

let handler = async (m, { senderKey, conn, usedPrefix, text }) => {
  let user = db.data.users[senderKey]
  const cooldown = getCooldown(604800000, user)
  let time = user.lastmaling + cooldown
  if (new Date() - user.lastmaling < cooldown) return m.reply(`📮Anda sudah merampok bank\nTunggu selama ⏲️ ${msToDuration(time - new Date())} lagi`)
  let money = `${Math.floor(Math.random() * 30000)}`.trim()
  let exp = `${Math.floor(Math.random() * 999)}`.trim()
  let kardus = `${Math.floor(Math.random() * 1000)}`.trim()
  user.money += money * 1
  user.exp += exp * 1
  user.kardus += kardus * 1
  user.lastmaling = new Date() * 1
  m.reply(`Selamat kamu mendapatkan : \n💰+${toRupiah(money)} Money\📦+${toRupiah(kardus)} Kardus\n✨+${toRupiah(exp)} Exp`)
  setTimeout(() => {
    conn.reply(m.chat, `Yuk waktunya Maling lagi 👋…`, m)
  }, cooldown)
}
handler.help = ["maling"]
handler.tags = ["rpg"]
handler.command = /^(maling)/i
handler.register = true
handler.group = true
handler.rpg = true
handler.energy = 5
export default handler
