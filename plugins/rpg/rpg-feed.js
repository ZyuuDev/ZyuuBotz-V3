import { msToDuration } from "../../lib/func.js"

let petTypes = ["cat", "dog", "horse", "fox", "robo"]

let handler = async (m, { senderKey, conn, args, usedPrefix }) => {
  let info = `
- List Pet:
${global.rpg.emoticon("cat")} Cat
${global.rpg.emoticon("dog")} Dog
${global.rpg.emoticon("horse")} Horse
${global.rpg.emoticon("fox")} Fox
${global.rpg.emoticon("robo")} Robo

Contoh : 
${usedPrefix}feed cat 2
`.trim()

  let pesan = pickRandom(["nyummm~", "thanks", "thankyou ^-^", "...", "thank you~", "arigatou ^-^"])
  let type = (args[0] || "").toLowerCase()
  let user = global.db.data.users[senderKey]

  if (!petTypes.includes(type)) return m.reply(info)

  let count = args[1] && args[1].length > 0 ? Math.max(parseInt(args[1]), 1) : 1
  if (isNaN(count)) count = 1

  let pet = type
  let petName = pet.charAt(0).toUpperCase() + pet.slice(1)
  let petEmoji = global.rpg.emoticon(pet)

  if (user[pet] === 0) return m.reply(`You don't have a ${petName} yet!`)
  if (user[pet] > 10) return m.reply(`Your ${petName} is already at max level!`)

  let timeSinceLastFeed = new Date() - user[`${pet}lastfeed`]
  let timeRemaining = 60000 - timeSinceLastFeed

  if (timeSinceLastFeed > 60000) {
    if (user.petfood >= count) {
      user.petfood -= count
      user[`${pet}exp`] += 20 * count
      user[`${pet}lastfeed`] = new Date() * 1

      m.reply(`Feeding your ${petName} ${count}x...\n${petEmoji} ${petName}: ${pesan}`)

      let leveledUp = false
      while (user[pet] > 0 && user[`${pet}exp`] >= user[pet] * 100 && user[pet] <= 10) {
        user[`${pet}exp`] -= user[pet] * 100
        user[pet] += 1
        leveledUp = true
      }
      if (leveledUp) {
        m.reply(`Congratulations! Your ${petName} leveled up to level ${user[pet]}!`)
      }
    } else {
      m.reply(`Your pet food is not enough. You need ${count} but only have ${user.petfood}.`)
    }
  } else {
    m.reply(`Your ${petName} is full, try feeding it again in\n➞ ${msToDuration(timeRemaining)}`)
  }
}

handler.help = ["feed"]
handler.tags = ["rpg"]
handler.command = /^(feed(ing)?)$/i
handler.register = true
handler.group = true
handler.rpg = true
export default handler

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)]
}
