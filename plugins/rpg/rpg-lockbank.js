import { msToDuration } from "../../lib/func.js"

let handler = async (m, { senderKey, conn }) => {
  let user = global.db.data.users[senderKey]
  if (new Date() - user.lockBankCD < 36000000) return m.reply(`Bank kamu sudah terkunci selama ${getTime(36000000, user.lockBankCD)}`)
  user.lockBankCD = new Date() * 1
  m.reply("Berhasil mengkunci bank untuk 10jam kedepan")
}
handler.help = ["lockbank"]
handler.tags = ["rpg", "premium"]
handler.command = ["lockbank"]
handler.rpg = true
handler.group = true
handler.premium = true
export default handler

function getTime(cooldown, date) {
  let __timers = new Date() - date
  let _timers = cooldown - __timers
  let timers = msToDuration(_timers)
  return timers
}
