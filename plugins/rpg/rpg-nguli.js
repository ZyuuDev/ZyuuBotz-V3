import { getCooldown } from "../../lib/rpgCooldown.js"
import { msToDuration, scaleReward } from "../../lib/func.js"
import fs from "fs"

let handler = async (m, { senderKey, conn }) => {
  let user = global.db.data.users[senderKey]
  const cooldown = getCooldown(86400000, user)

  if (Date.now() - user.lastnguli > cooldown) {
    let limitReward = scaleReward(10, user.level)
    user.limit += limitReward
    conn.adReply(m.chat, `Selamat kamu mendapatkan +${limitReward} limit`, "N G U L I", "", fs.readFileSync("./media/rpg_work.jpg"), global.config.website, m)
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
