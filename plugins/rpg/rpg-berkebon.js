import { msToDuration, scaleReward } from "../../lib/func.js"
import fs from "fs"

const timeout = 1800000

let handler = async (m, { senderKey, conn, usedPrefix, text }) => {
  let user = global.db.data.users[senderKey]
  let lastTime = user.lastberkebon || 0
  let timeDiff = new Date() - lastTime
  let timeLeft = timeout - timeDiff

  if (timeDiff < timeout) {
    return conn.reply(m.chat, `Mohon Menunggu Selama ${msToDuration(timeLeft)} Untuk Berkebun Kembali...`, m)
  }

  if (user.bibitpisang < 100 || user.bibitanggur < 100 || user.bibitmangga < 100 || user.bibitjeruk < 100 || user.bibitapel < 100) {
    let neededSeeds = `
📮 Kamu Membutuhkan Bibit:
${user.bibitpisang < 100 ? `${global.rpg.emoticon("bibitpisang")} BibitPisang: ${100 - user.bibitpisang}` : ""}
${user.bibitanggur < 100 ? `${global.rpg.emoticon("bibitanggur")} BibitAnggur: ${100 - user.bibitanggur}` : ""}
${user.bibitmangga < 100 ? `${global.rpg.emoticon("bibitmangga")} BibitMangga: ${100 - user.bibitmangga}` : ""}
${user.bibitjeruk < 100 ? `${global.rpg.emoticon("bibitjeruk")} BibitJeruk: ${100 - user.bibitjeruk}` : ""}
${user.bibitapel < 100 ? `${global.rpg.emoticon("bibitapel")} BibitApel: ${100 - user.bibitapel}` : ""}`.trim()

    return conn.reply(m.chat, neededSeeds, m)
  }

  let eventChance = Math.random()
  let multiplier = 1
  let eventMsg = "🌤️ *Cuaca Cerah!* Tanamanmu tumbuh normal tanpa kendala."

  if (eventChance > 0.8) {
    eventMsg = "🌧️ *Hujan Lebat!* Tanamanmu sangat subur, hasil panen melonjak drastis! (+50%)"
    multiplier = 1.5
  } else if (eventChance < 0.2) {
    eventMsg = "🐛 *Serangan Hama!* Aduh, sebagian tanamanmu gagal panen. (-50%)"
    multiplier = 0.5
  }

  let hasilPanen = {
    pisang: Math.floor(scaleReward(Math.floor(Math.random() * 100), user.level) * multiplier),
    anggur: Math.floor(scaleReward(Math.floor(Math.random() * 100), user.level) * multiplier),
    mangga: Math.floor(scaleReward(Math.floor(Math.random() * 100), user.level) * multiplier),
    jeruk: Math.floor(scaleReward(Math.floor(Math.random() * 100), user.level) * multiplier),
    apel: Math.floor(scaleReward(Math.floor(Math.random() * 100), user.level) * multiplier),
  }

  let hasilPanenMessage = `${eventMsg}\n\n⌛ Hasil Panen Kamu:
${global.rpg.emoticon("pisang")} Pisang: ${hasilPanen.pisang}
${global.rpg.emoticon("anggur")} Anggur: ${hasilPanen.anggur}
${global.rpg.emoticon("mangga")} Mangga: ${hasilPanen.mangga}
${global.rpg.emoticon("jeruk")} Jeruk: ${hasilPanen.jeruk}
${global.rpg.emoticon("apel")} Apel: ${hasilPanen.apel}`

  Object.keys(hasilPanen).forEach((key) => {
    user[key] += hasilPanen[key]
    user[`bibit${key}`] -= 100
    global.db.data.bots.stock[`bibit${key}`] += 100
  })

  user.lastberkebon = new Date() * 1

  conn.reply(m.chat, "Sedang Menanam Bibit...", m)
  setTimeout(() => {
    conn.adReply(m.chat, hasilPanenMessage.trim(), "B E R K E B U N", "", fs.readFileSync("./media/rpg_farming.jpg"), global.config.website, m)
  }, 20000)
}

handler.help = ["berkebun"]
handler.tags = ["rpg"]
handler.command = /^(berkebun|berkebon)/i
handler.register = true
handler.group = true
handler.rpg = true
handler.energy = 5
export default handler
