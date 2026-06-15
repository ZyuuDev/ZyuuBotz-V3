import { getCooldown } from "../../lib/rpgCooldown.js"
import { msToDuration } from "../../lib/func.js" // import msToDuration just in case

let handler = async (m, { senderKey, conn }) => {
  let user = global.db.data.users[senderKey]
  const cooldown = getCooldown(86400000, user)

  if (Date.now() - user.lastnguli > cooldown) {
    user.limit += 10
    m.reply("_🎉Selamat kamu mendapatkan +10 limit_")
    user.lastnguli = Date.now()
  } else {
    let timers = cooldown - (Date.now() - user.lastnguli)
    if (typeof msToDuration !== "undefined") {
      m.reply(`[💬] Anda sudah mengklaim upah nguli hari ini. Tunggu ${msToDuration(timers)}`)
    } else {
      m.reply("[💬] Anda sudah mengklaim upah nguli hari ini")
    }
  }
}
handler.help = ["nguli"]
handler.tags = ["rpg"]
handler.command = /^(nguli)$/i
handler.register = true
handler.group = true
handler.rpg = true
export default handler
