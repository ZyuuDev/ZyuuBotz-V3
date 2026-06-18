import { msToDuration, toRupiah, scaleReward } from "../../lib/func.js"
import fs from "fs"

let handler = async (m, { senderKey, conn }) => {
  let __timers = new Date() - global.db.data.users[senderKey].lastclaim
  let _timers = 43200000 - __timers
  let timers = msToDuration(_timers)
  let user = global.db.data.users[senderKey]
  if (new Date() - global.db.data.users[senderKey].lastclaim > 43200000) {
    let moneyReward = scaleReward(1000, user.level)
    let potionReward = scaleReward(1, user.level)
    conn.adReply(m.chat, `Kamu sudah mengclaim dan mendapatkan *${toRupiah(moneyReward)} Money* ${global.rpg.emoticon("money")} dan *${potionReward} Potion* ${global.rpg.emoticon("potion")}`, "C O L L E C T", "", fs.readFileSync("./media/rpg_daily.jpg"), global.config.website, m)
    user.money += moneyReward
    user.potion += potionReward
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
