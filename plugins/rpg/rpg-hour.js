import { msToDuration } from "../../lib/func.js"

const rewards = {
  exp: 19,
  money: 99,
}

const cooldown = 3600000

let handler = async (m, { senderKey, conn }) => {
  let user = global.db.data.users[senderKey]
  const timers = cooldown - (Date.now() - user.lastclaim)
  if (Date.now() - user.lastclaim < cooldown) return m.reply(`You have already claimed this daily claim!, wait for *${msToDuration(timers)}*`)
  let text = ""
  for (let reward of Object.keys(rewards)) {
    if (!(reward in user)) continue
    user[reward] += rewards[reward]
    text += `*+${rewards[reward]}* ${global.rpg.emoticon(reward)}${reward}\n`
  }
  conn.reply(m.chat, "*––––––『 HOUR 』––––––* \n\n" + text.trim(), m)
  user.lastclaim = Date.now()
}
handler.help = ["hourclaim"]
handler.tags = ["xp"]
handler.command = /^(hourclaim|hour)$/i
handler.register = true
handler.group = true
handler.cooldown = cooldown
handler.rpg = true
export default handler
