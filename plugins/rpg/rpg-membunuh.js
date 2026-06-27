import { checkUser } from "../../lib/checkUser.js"
import { msToDuration, toRupiah } from "../../lib/func.js"

let handler = async (m, { senderKey, conn, text, usedPrefix, command }) => {
  let users = global.db.data.users
  let dapat = Math.floor(Math.random() * 100000)
  let healtu = Math.floor(Math.random() * 100)
  let who = m.mentionedJid[0] ? m.mentionedJid[0] : m.quoted ? m.quoted.sender : false
  if (!who) return m.reply("Tag orang yang mau kamu Bunuh!")

  const quotedKey = await checkUser(conn, who)

  if (typeof global.db.data.users[quotedKey] == "undefined") return m.reply("Pengguna tidak ada didalam data base")
  if (users[quotedKey].level > users[senderKey].level) return m.reply(`Level kamu harus lebih tinggi dari @${quotedKey.split("@")[0]} Untuk bisa Membunuhnya!`, false, { mentions: [quotedKey] })

  let __timers = new Date() - global.db.data.users[senderKey].lastsda
  let _timers = 3600000 - __timers
  let timers = msToDuration(_timers)

  if (new Date() - global.db.data.users[senderKey].lastsda > 3600000) {
    if (10 > users[quotedKey].health) return m.reply("Target sudah tidak memiliki health 💉, kondisinya sekarat! Jangan buang tenagamu.")
    if (100 > users[quotedKey].money) return m.reply("💠Target sangat miskin, tidak memiliki apapun untuk dirampok :(💠")

    let rand = Math.random()
    let failureChance = 0.2
    let multiplier = 1

    if (users[senderKey].skill === "shadow") {
      failureChance = 0.05
      multiplier = 1.3
    }

    if (rand < failureChance) {
      // Counter attack
      let myDmg = Math.floor(Math.random() * 50) + 20
      users[senderKey].health -= myDmg
      global.db.data.users[senderKey].lastsda = new Date() * 1
      conn.reply(m.chat, `⚠️ *SERANGAN BALIK!*\nTarget menyadari niat pembunuhanmu dan melawan balik secara brutal!\nDarah kamu berkurang -${myDmg} health 💔`, m)
    } else {
      let finalBounty = Math.floor(dapat * multiplier)
      users[quotedKey].health -= healtu * 1
      users[quotedKey].money -= finalBounty
      users[senderKey].money += finalBounty
      global.db.data.users[senderKey].lastsda = new Date() * 1
      let shadowText = users[senderKey].skill === "shadow" ? "\n👤 *Assassin Instinct!* Bonus rampasan +30%!" : ""
      conn.reply(m.chat, `🔪 *EKSEKUSI BERHASIL!*\nTarget berhasil ditikam dan kamu menggasak bawaannya.\n💰 Pendapatan: +${toRupiah(finalBounty)} Money${shadowText}\n🩸 Darah target: -${healtu} Health ❤`, m)
    }
  } else {
    conn.reply(m.chat, `Anda sudah membunuh dan masih menjadi buronan, tunggu ${timers} untuk aman beraksi lagi.`, m)
  }
}
handler.help = ["membunuh"]
handler.tags = ["rpg"]
handler.command = /^(membunuh)$/i
handler.register = true
handler.group = true
handler.rpg = true
export default handler
