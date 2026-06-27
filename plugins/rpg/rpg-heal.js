let handler = async (m, { senderKey, args, usedPrefix }) => {
  let user = global.db.data.users[senderKey]
  if (user.health >= 100) return m.reply(`❤️ Darah lu udah full 100! Mubazir pake potion woy.`)

  const healPerPotion = 40 + user.cat * 4 // Cat pet bonus
  let count = Math.max(1, Math.min(Number.MAX_SAFE_INTEGER, (isNumber(args[0]) && parseInt(args[0])) || Math.round((100 - user.health) / healPerPotion))) * 1

  if (user.potion < count) return m.reply(`🥤 Potion lu kurang ${count - user.potion} biji lagi!\nLu punya ${user.potion} 🥤potion. Beli di ${usedPrefix}pasar potion.`)

  user.potion -= count
  user.health += healPerPotion * count
  if (user.health > 100) user.health = 100

  let healed = healPerPotion * count
  m.reply(`🥤 *HEAL SUKSES!*\nLu udah minum ${count} potion dan recover *+${healed} HP*!\n❤️ Health sekarang: ${user.health}/100`)
}

handler.help = ["heal"]
handler.tags = ["rpg"]
handler.command = /^(heal)$/i
handler.register = true
handler.group = true
handler.rpg = true
export default handler

function isNumber(number) {
  if (!number) return number
  number = parseInt(number)
  return typeof number == "number" && !isNaN(number)
}
