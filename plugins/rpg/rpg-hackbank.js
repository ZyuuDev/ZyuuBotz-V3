import { checkUser } from "../../lib/checkUser.js"
import { msToDuration, toRupiah } from "../../lib/func.js"
import { getCooldown } from "../../lib/rpgCooldown.js"

let handler = async (m, { senderKey, conn, usedPrefix, command, text }) => {
  let who = m.mentionedJid[0] ? m.mentionedJid[0] : m.quoted ? m.quoted.sender : text ? text.replace(/[^0-9]/g, "") + "@s.whatsapp.net" : false
  if (!who) return m.reply(`Mana targetnya bang?\nContoh: ${usedPrefix + command} @${senderKey.split("@")[0]}`, false, { mentions: [senderKey] })

  const quotedKey = await checkUser(conn, who)
  let user = global.db.data.users

  if (typeof user[quotedKey] == "undefined") return m.reply("Databasenya ga kenal sama target lu.")
  if (user[quotedKey].bank < 1000000) return m.reply("Bank target kering kerontang (saldo < 1juta), ogah njebolnya.")

  let lockPas = new Date() - (user[quotedKey].lockBankCD || 0)
  if (lockPas < 36000000) return m.reply(`Sistem bank target lagi di-lockdown sama satpam cyber. Lu gabisa nembus firewallnya sampe ${msToDuration(36000000 - lockPas)} lagi.`)

  const cooldown = getCooldown(10800000, user[senderKey]) // 3 Jam cooldown aslinya
  let myCd = new Date() - (user[senderKey].lasthackbank || 0)

  if (myCd < cooldown) return conn.reply(m.chat, `Polisi internet masih ngelacak IP lu dari hekeran kemarin. Tiarap dulu ${msToDuration(cooldown - myCd)} bro!`, m)
  if (user[senderKey].level < user[quotedKey].level) return m.reply("Target levelnya lebih tinggi, algoritma lu mental bang!")

  user[senderKey].lasthackbank = new Date() * 1

  let r = Math.random()
  if (r < 0.3) {
    // 30% CHANCE TERCIDUK!
    let denda = scaleReward(user[senderKey].money > 100000 ? 50000 : 10000)
    user[senderKey].money -= denda
    if (user[senderKey].money < 0) user[senderKey].money = 0
    user[senderKey].health -= 50
    if (user[senderKey].health < 0) user[senderKey].health = 0

    return m.reply(`🚨 *TERCIDUK SATGAS SIBER!* 🚨\nSistem lo ketahuan pas lagi masup SQL Injection! Polisi grebek rumah lu.\nLu dihajar sampe gagar otak (-50 HP) dan bayar denda ${toRupiah(denda)} Money!`)
  }

  let dapat = Math.floor(Math.random() * 500000) + 100000 // 100k - 600k
  if (dapat > user[quotedKey].bank) dapat = Math.floor(user[quotedKey].bank / 2) // jgn lgsg abisin

  user[quotedKey].bank -= dapat
  user[senderKey].money += dapat

  let pText = `💻 *HACKING BERHASIL!!* 💻\nAnonymous connection... bypassed!\nBrute-forcing PIN target... SUCCESS!\n\nLu berhasil nguras brankas ATM @${quotedKey.split("@")[0]}\nLu narik *+${toRupiah(dapat)} Money* masuk ke dompet lu.`

  conn.reply(m.chat, pText, m, { mentions: [quotedKey] })
}

function scaleReward(val) {
  return val // dummy
}

handler.help = ["hackbank"]
handler.tags = ["rpg"]
handler.command = ["hackbank"]
handler.rpg = true
handler.group = true
export default handler
