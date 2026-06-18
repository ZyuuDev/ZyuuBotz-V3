import { canLevelUp, xpRange } from "../../lib/levelling.js"
import canvafy from "canvafy"
import fs from "fs"
import { delay, levelMultiplier } from "../../lib/func.js"
import uploadFile from "../../lib/uploadFile.js"

export async function before(m, { conn, senderKey, setting }) {
  if (!/lid|@s.whatsapp.net/.test(senderKey)) return
  let user = global.db.data.users
  let chat = global.db.data.chats[m.chat]
  if (m.fromMe || !m.isGroup || chat?.mute || chat?.isBanned || user?.[senderKey]?.banned) return
  if (m.text.startsWith("=>") || m.text.startsWith(">") || m.text.startsWith(".") || m.text.startsWith("#") || m.text.startsWith("!") || m.text.startsWith("/") || m.text.startsWith("/")) return
  if (chat.autolevelup || user[senderKey]?.autolevelup) {
    if (canLevelUp(user[senderKey]?.level || 0, user[senderKey]?.exp || 0, 38)) {
      await conn.readAndComposing(m)
      if (setting.delay > 0) await delay(setting.delay)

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
    }
    return !0
  }
  return !0
}

export async function canvafyRank(avatar, username, status, level, rank, cxp, rxp) {
  const background = fs.readFileSync("./media/levelup_bg.png")
  const backgroundUrl = await uploadFile(background)
  const rankBuffer = await new canvafy.Rank().setAvatar(avatar).setBackground("image", backgroundUrl).setUsername(username).setBorder("#FF00F1").setBarColor("#FF00F1").setStatus(status).setLevel(level).setRank(rank).setCurrentXp(cxp).setRequiredXp(rxp).build()
  return rankBuffer
}
