import { capitalize, delay } from "../../lib/func.js"

let handler = async (m, { senderKey, conn, usedPrefix, command, text }) => {
  let data = Object.keys(resep)
  let emot = (v) => global.rpg.emoticon(v)
  let listResep = data
    .map((v, i) => {
      return `${capitalize(v)} ${emot(v)}\nBahan : \n${resep[v].map((v) => `• ${capitalize(v)} ${emot(v)}`).join("\n")}`.trim()
    })
    .join("\n\n")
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

  await m.reply(`Sedang memasak ${count} ${capitalize(type)} 👨‍🍳🍳`)
  await delay(5000)
  await m.reply(`${count} ${capitalize(type)} ${emot(type)} telah jadi!`)

  required.forEach((v) => {
    user[v] -= count
  })
  if (!user[type]) user[type] = 0
  user[type] += count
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
