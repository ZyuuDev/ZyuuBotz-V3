import { msToDuration, toRupiah, scaleReward } from "../../lib/func.js"
import fs from "fs"

let handler = async (m, { senderKey, conn }) => {
  let user = global.db.data.users[senderKey]
  let __timers = new Date() - (user.lastclaim || 0)
  let _timers = 43200000 - __timers
  let timers = msToDuration(_timers)

  if (new Date() - (user.lastclaim || 0) > 43200000) {
    let moneyReward = scaleReward(Math.floor(Math.random() * 2000) + 1000, user.level)
    let potionReward = scaleReward(1, user.level)

    // Gacha drops
    let items = ["trash", "wood", "rock", "string", "iron", "gold", "diamond"]
    let dropRates = [0.4, 0.25, 0.15, 0.1, 0.05, 0.03, 0.02] // Probabilities

    let getDrop = () => {
      let r = Math.random()
      let s = 0
      for (let i = 0; i < dropRates.length; i++) {
        s += dropRates[i]
        if (r <= s) return items[i]
      }
      return "trash"
    }

    let item1 = getDrop()
    let item2 = getDrop()

    user.money += moneyReward
    user.potion += potionReward
    user[item1] = (user[item1] || 0) + 1
    user[item2] = (user[item2] || 0) + 1
    user.lastclaim = new Date() * 1

    let text = `📦 *DAILY COLLECT* 📦\nKamu menyusuri area sekitar dan menemukan:\n`
    text += `• ${global.rpg.emoticon("money")} Money: *${toRupiah(moneyReward)}*\n`
    text += `• ${global.rpg.emoticon("potion")} Potion: *${potionReward}*\n\n`
    text += `✨ *Bonus Loot Drop:* \n• 1x ${global.rpg.emoticon(item1)} ${item1}\n• 1x ${global.rpg.emoticon(item2)} ${item2}`

    conn.adReply(m.chat, text, "C O L L E C T", "Gacha Daily Drop", fs.readFileSync("./media/rpg_daily.jpg"), global.config.website, m)
  } else {
    conn.reply(m.chat, `Silahkan tunggu *${timers}* lagi untuk bisa mengclaim daily.`, m)
  }
}
handler.help = ["collect"]
handler.tags = ["rpg"]
handler.command = /^(collect)$/i
handler.register = true
handler.group = true
handler.rpg = true
export default handler
