import { msToDuration, scaleReward } from "../../lib/func.js"
import { getCooldown } from "../../lib/rpgCooldown.js"
import fs from "fs"

let handler = async (m, { senderKey, conn, usedPrefix }) => {
  let user = global.db.data.users[senderKey]
  const cooldown = getCooldown(600000, user) // 10 menit
  let timePassed = new Date() - (user.lastberburu || user.lastmisi || 0)

  if (timePassed < cooldown) return m.reply(`Nafas dulu bang, badan lu masih bau lumpur hutan. Tunggu ${msToDuration(cooldown - timePassed)} lagi untuk berburu.`)

  let hewanTypes = ["banteng", "harimau", "gajah", "kambing", "panda", "buaya", "kerbau", "sapi", "monyet", "babihutan", "babi", "ayam"]
  let tangkapan = {}

  for (let hewan of hewanTypes) {
    if (Math.random() < 0.3) {
      tangkapan[hewan] = scaleReward(Math.floor(Math.random() * 5) + 1, user.level)
      user[hewan] = (user[hewan] || 0) + tangkapan[hewan]
    }
  }

  let eventMsg = "🕸️ *DOR DOR!* Peluru melesat menjatuhkan hewan liar!"
  let r = Math.random()

  let rareMsg = ""
  if (r < 0.0005) {
    // 0.05%
    user.naga = (user.naga || 0) + 1
    rareMsg = "\n\n🌋 *MUKJIZAT ALAM SEMESTA!!* Langit mendung merah, lo berhasil membunuh *NAGA (Legenda)* 😱 Sejarah mencatat namamu!"
    eventMsg = ""
  } else if (r < 0.005) {
    // 0.5%
    user.dinosaurus = (user.dinosaurus || 0) + 1
    rareMsg = "\n\n🦖 *APAKAH INI JURASSIC?!* Ya Tuhan peluru lu nembus kulit *Dinosaurus*!! Lu dapet 1 ekor buat dijual 😱"
    eventMsg = ""
  } else if (r < 0.02) {
    // 2%
    user.singaputih = (user.singaputih || 0) + 1
    rareMsg = "\n\n🌟 *SUPER LANGKA!* Lo nangkep primadona hutan *Singa Putih* hidup-hidup. Mantep abis!"
    eventMsg = ""
  } else if (r > 0.8 && r < 0.85) {
    eventMsg = "⚠️ *DIKEJAR INDUKNYA!* Peluru meleset, lo dikejar kawanannya sampai kecapean. (Health -20)"
    user.health -= 20
    if (user.health < 0) user.health = 0
  } else if (r > 0.95) {
    eventMsg = "✨ *AMBUSH SUKSES!* Gaya berburumu mulus tanpa suara, lo hoki nemu brankas tua sisa penjajah. +2 Diamond!"
    user.diamond = (user.diamond || 0) + 2
  }

  let mapEmoji = { banteng: "🐃", harimau: "🐅", gajah: "🐘", kambing: "🐐", panda: "🐼", buaya: "🐊", kerbau: "🐃", sapi: "🐂", monyet: "🐒", babihutan: "🐗", babi: "🐖", ayam: "🐔" }

  let hslText = ""
  for (let [k, v] of Object.entries(tangkapan)) {
    hslText += `\n${mapEmoji[k]} ${k.charAt(0).toUpperCase() + k.slice(1)}: ${v}`
  }
  if (hslText === "") hslText = "\nZONK! Peluru habis ga dapet buruan satupun wkwkwk."

  user.lastmisi = new Date() * 1
  user.lastberburu = new Date() * 1

  let fullMsg = `${eventMsg}${rareMsg}\n\n*📮 Hasil Berburu Mu:${hslText}*`
  conn.adReply(m.chat, fullMsg, "B E R B U R U", "", fs.readFileSync("./media/rpg_berburu.jpg"), global.config.website, m)
}
handler.help = ["berburu"]
handler.tags = ["rpg"]
handler.command = /^(berburu)$/i
handler.register = true
handler.group = true
handler.rpg = true
handler.level = 10
handler.energy = 5
export default handler
