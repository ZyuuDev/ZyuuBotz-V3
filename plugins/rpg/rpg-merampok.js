import { checkUser } from "../../lib/checkUser.js"
import { msToDuration, toRupiah } from "../../lib/func.js"
import { getCooldown } from "../../lib/rpgCooldown.js"

let handler = async (m, { senderKey, conn, text, usedPrefix, command }) => {
  let users = global.db.data.users
  let who = m.mentionedJid[0] ? m.mentionedJid[0] : m.quoted ? m.quoted.sender : false
  if (!who) return m.reply("Tag target yang mau lu rampok!")

  const quotedKey = await checkUser(conn, who)
  if (typeof global.db.data.users[quotedKey] == "undefined") return m.reply("Pengguna tidak ada di dalam database.")
  if (users[quotedKey].level > users[senderKey].level) return m.reply(`Nying nyadar diri, level lu masih cupu dibanding @${quotedKey.split("@")[0]}!`, false, { mentions: [quotedKey] })

  let user = global.db.data.users[senderKey]
  const cooldown = getCooldown(900000, user) // 15 menit
  let timePassed = new Date() - user.lastrampok

  if (timePassed < cooldown) return m.reply(`Lu masih diburu aparat karena perampokan terakhir, ngumpet lah selama ${msToDuration(cooldown - timePassed)} lagi.`)
  if (10000 > users[quotedKey].money) return m.reply("Target gembel abis, uang di bawah 10k ngga pantes dirampok.")

  let limitGaji = 500000
  let dapat = Math.floor(Math.random() * 200000)
  if (users[quotedKey].money < dapat) dapat = Math.floor(users[quotedKey].money / 2)
  if (dapat > limitGaji) dapat = limitGaji

  let r = Math.random()
  if (r < 0.15) {
    // Counter attack!
    let rampasBalik = Math.floor(Math.random() * 100000)
    if (user.money < rampasBalik) rampasBalik = user.money

    users[quotedKey].money += rampasBalik
    user.money -= rampasBalik
    user.health -= 30
    if (user.health < 0) user.health = 0

    m.reply(
      `⚠️ *TARGET MELAWAN BALIK!* 
@${quotedKey.split("@")[0]} ternyata bawa beceng! Lu ditembak (Health -30) dan uang rampokan lu ${toRupiah(rampasBalik)} dirampas balik sama dia!`,
      false,
      { mentions: [quotedKey] },
    )
  } else {
    users[quotedKey].money -= dapat
    user.money += dapat
    let bonusRole = (user.roleBonus || 0) * 1000
    user.money += bonusRole
    m.reply(
      `🔫 *PERAMPOKAN SUKSES!*
Uang sebesar ${toRupiah(dapat)} berhasil dipindahkan secara paksa dari saku @${quotedKey.split("@")[0]}.${bonusRole > 0 ? `\n(Bonus Role Preman: +${toRupiah(bonusRole)})` : ""}`,
      false,
      { mentions: [quotedKey] },
    )
  }

  user.lastrampok = new Date() * 1
}
handler.help = ["merampok"]
handler.tags = ["rpg"]
handler.command = /^(merampok)$/i
handler.register = true
handler.group = true
handler.rpg = true
handler.energy = 5
export default handler
