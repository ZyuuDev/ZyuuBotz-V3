let handler = async (m, { senderKey }) => {
  let user = global.db.data.users[senderKey]
  let e = user.energy || 0
  let max = 100
  let persen = Math.floor((e / max) * 100)

  let caption = `⚡ *STATUS ENERGI*\n\n${bar(e)} ${e} / ${max}\n\n`

  if (e >= 80) caption += `💪 Energi lu penuh bos! Gas adventure, dungeon, mining!`
  else if (e >= 40) caption += `😐 Energi masih oke. Istirahat kalau mulai capek.`
  else if (e >= 10) caption += `😩 Lu lagi ngos-ngosan. Makan dulu biar recover!`
  else caption += `💀 Lu udh mau pingsan! Istirahat atau makan makanan RPG!`

  m.reply(caption)
}
handler.help = ["energy"]
handler.tags = ["rpg"]
handler.command = /^(energy|stamina)$/i
export default handler

function bar(p) {
  let blocks = 10
  let filled = Math.max(0, Math.min(blocks, Math.floor(p / 10)))
  let empty = blocks - filled
  return "█".repeat(filled) + "░".repeat(empty)
}
