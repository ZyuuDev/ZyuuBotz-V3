import { capitalize, delay } from "../../lib/func.js"

let handler = async (m, { senderKey, conn, usedPrefix, command, text }) => {
  let data = Object.keys(resep)
  let emot = (v) => global.rpg.emoticon(v)
  let listResep = data.map((v) => `${capitalize(v)} ${emot(v)}\nBahan : \n${resep[v].map((v) => `• ${capitalize(v)} ${emot(v)}`).join("\n")}`).join("\n\n")
  let example = `\n\nContoh: \n${usedPrefix + command} steak 2`
  let user = global.db.data.users[senderKey]

  let typeArgs = (text || "").toLowerCase().split(/\s+/)
  let type = typeArgs[0]
  let count = typeArgs[1] ? Math.max(parseInt(typeArgs[1]), 1) : 1
  if (isNaN(count)) count = 1

  if (!type) return m.reply(`Kamu ingin masak apa? \n\n${listResep + example}`)
  if (!data.includes(type)) return m.reply(`Tidak dapat menemukan masakan! \n\n${listResep + example}`)

  let required = resep[type]
  let bahan = required.filter((v) => !user[v] || user[v] < count)
  if (bahan.length) return m.reply(`Kamu membutuhkan tambahan bahan \n${bahan.map((v) => `• ${capitalize(v)} ${emot(v)} x${count}`).join("\n")}`)

  await m.reply(`👨‍🍳 Mempersiapkan bahan-bahan untuk ${count} ${capitalize(type)}...`)
  await delay(2500)
  await m.reply(`🔥 Menyalakan kompor dan mulai memasak... *Srrsshhh*`)
  await delay(2500)

  required.forEach((v) => {
    user[v] -= count
  })
  if (!user[type]) user[type] = 0

  let rand = Math.random()
  if (rand < 0.15) {
    // Gosong
    m.reply(`⚠️ *YAAH GOSONG!* 😭\nKamu asyik main HP dan lupa mematikan api, ${count} ${capitalize(type)} hangus jadi arang. Sayang sekali bahan-bahanmu terbuang sia-sia.`)
  } else if (rand > 0.9) {
    // Perfect
    user[type] += count * 2
    m.reply(`✨ *PERFECT DISH!* 🌟\nKeajaiban koki! Masakanmu luar biasa merekah dan lezat, alhasil porsinya jadi dua kali lipat!\nKamu mendapatkan ${count * 2} ${capitalize(type)} ${emot(type)}!`)
  } else {
    // Normal
    user[type] += count
    m.reply(`🍲 *Masakan Selesai!* \n${count} ${capitalize(type)} ${emot(type)} telah siap dihidangkan! Aromanya sangat sedap.`)
  }
}
handler.help = ["cook"]
handler.tags = ["rpg"]
handler.command = /^(masak|cook)$/i
handler.register = true
handler.group = true
handler.rpg = true
export default handler

let resep = {
  steak: ["sapi", "garam"],
  ayam_goreng: ["ayam", "garam", "minyak"],
  ribs: ["babi", "garam"],
  roti: ["gandum"],
  udang_goreng: ["udang", "minyak", "garam"],
  bacon: ["babi"],
}
