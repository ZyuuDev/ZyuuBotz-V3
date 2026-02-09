import { msToDuration, toRupiah } from "../../lib/func.js"

let handler = async (m, { senderKey, conn }) => {
  let __timers = new Date() - global.db.data.users[senderKey].lastclaim
  let _timers = 43200000 - __timers
  let timers = msToDuration(_timers)
  let user = global.db.data.users[senderKey]
  if (new Date() - global.db.data.users[senderKey].lastclaim > 43200000) {
    conn.reply(m.chat, `Kamu sudah mengclaim dan mendapatkan *${toRupiah(1000)} Money* ${global.rpg.emoticon("money")} dan *1 Potion* ${global.rpg.emoticon("potion")}`, m)
    user.money += 1000
    user.potion += 1
    user.lastclaim = new Date() * 1
  } else conn.reply(m.chat, `silahkan tunggu *${timers}* lagi untuk bisa mengclaim lagi`, m)
}
handler.help = ["collect"]
handler.tags = ["rpg"]
handler.command = /^(collect)$/i
handler.register = true
handler.group = true
handler.rpg = true
export default handler
