import { canLevelUp, xpRange } from "../../lib/levelling.js"
import { levelMultiplier } from "../../lib/func.js"
import { canvafyRank } from "../_functionBefore/_autolevelup.js"

let handler = async (m, { conn, senderKey }) => {
  try {
    let user = global.db.data.users
    if (!canLevelUp(user[senderKey].level, user[senderKey].exp, 38)) {
      let { min, xp, max } = xpRange(user[senderKey].level, 38)
      return m.reply(
        `
Level ${user[senderKey].level} 📊
*${user[senderKey].exp - min} / ${xp}*
Kurang *${max - user[senderKey].exp}* lagi! ✨
`.trim(),
      )
    }
    await conn.loading(m, conn)
    let before = user[senderKey].level * 1
    while (canLevelUp(user[senderKey].level, user[senderKey].exp, 38)) user[senderKey].level++
    if (before !== user[senderKey].level) {
      let bonusPercent = Math.round((levelMultiplier(user[senderKey].level) - 1) * 100)
      let str = `
*🎉 C O N G R A T S 🎉*
*${before}* ➔ *${user[senderKey].level}* [ *${user[senderKey].role}* ]

*Bonus Hadiah RPG:* +${bonusPercent}%
*Note:* _Semakin tinggi level, semakin besar hadiah RPG yang kamu dapatkan_
`.trim()
      let member = Object.keys(user)
        .filter((v) => user[v].level > 0)
        .sort((a, b) => {
          const totalA = user[a].level
          const totalB = user[b].level
          return totalB - totalA
        })
      let { min, xp, max } = xpRange(user[senderKey].level, 38)
      const pp = await conn.getProfileImage(senderKey)
      const name = await conn.getName(senderKey)
      try {
        let img = await canvafyRank(pp, name, "online", user[senderKey].level, member.indexOf(senderKey), user[senderKey].exp - min, xp)
        await conn.sendFile(m.chat, img, "levelup.jpg", str, m)
      } catch (e) {
        let img = await canvafyRank(pp, name, "online", user[senderKey].level, member.indexOf(senderKey), user[senderKey].exp - min, xp)
        await conn.sendFile(m.chat, img, "levelup.jpg", str, m)
      }
    }
  } finally {
    await conn.loading(m, conn, true)
  }
}

handler.help = ["levelup"]
handler.tags = ["xp"]
handler.command = /^level(|up)$/i

export default handler
