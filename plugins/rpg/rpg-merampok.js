import { checkUser } from "../../lib/checkUser.js"
import { msToDuration, toRupiah } from "../../lib/func.js"
import { getCooldown } from "../../lib/rpgCooldown.js"

let handler = async (m, { senderKey, conn, text, usedPrefix, command }) => {
  let dapat = Math.floor(Math.random() * 100000)
  let users = global.db.data.users
  let who = m.mentionedJid[0] ? m.mentionedJid[0] : m.quoted ? m.quoted.sender : false
  if (!who) return m.reply("Tag orang yang mau kamu Rampok!")

  const quotedKey = await checkUser(conn, who)

  if (typeof global.db.data.users[quotedKey] == "undefined") return m.reply("Pengguna tidak ada didalam database")
  if (users[quotedKey].level > users[senderKey].level) return m.reply(`Level kamu harus lebih tinggi dari @${quotedKey.split("@")[0]} Untuk bisa merampoknya!`, false, { mentions: [quotedKey] })

  let user = global.db.data.users[senderKey]
  const cooldown = getCooldown(3600000, user)
  let __timers = new Date() - user.lastrampok
  let _timers = Math.max(cooldown - __timers, 0)
  let timers = msToDuration(_timers)

  if (new Date() - user.lastrampok > cooldown) {
    if (10000 > users[quotedKey].money) return m.reply("target gaada 💰uang bodoh, kismin dia")
    users[quotedKey].money -= dapat * 1
    users[senderKey].money += dapat * 1
    global.db.data.users[senderKey].lastrampok = new Date() * 1
    conn.reply(m.chat, `Berhasil merampok money target sebesar 💰${toRupiah(dapat)}`, m)
  } else conn.reply(m.chat, `Anda Sudah merampok dan berhasil sembunyi , tunggu ${timers} untuk merampok lagi`, m)
}
handler.help = ["merampok"]
handler.tags = ["rpg"]
handler.command = /^(merampok)$/i
handler.register = true
handler.group = true
handler.rpg = true
handler.energy = 5
export default handler
