import { toRupiah } from "../../lib/func.js"

const items = ["money", "chip"]

let handler = async (m, { senderKey, conn, args, usedPrefix }) => {
  let user = global.db.data.users[senderKey]
  let { stock } = global.db.data.bots
  let item = items.filter((v) => v in user && typeof user[v] == "number")
  let type = (args[0] || "").toLowerCase()
  let count = (args[1] && number(parseInt(args[1])) ? Math.max(parseInt(args[1]), 1) : /all/i.test(args[1]) ? Math.floor(parseInt(user[type])) : 1) * 1

  if (!item.includes(type)) return m.reply(`🎲 *MEJA JUDI*\n\nItem taruhan yang tersedia:\n${item.map((v) => `${global.rpg.emoticon(v)} ${v}`).join("\n")}\n\nContoh:\n${usedPrefix}judi money 100000\n${usedPrefix}judi chip all`)
  if (user[type] * 1 < count) return m.reply(`❌ Lu ga punya cukup *${type}* buat judi segitu! Saldo: ${toRupiah(user[type])}`)

  let moneyDulu = user[type] * 1
  try {
    // More balanced: both 0-100
    let Bot = Math.floor(Math.random() * 100)
    let Kamu = Math.floor(Math.random() * 100)
    let status, emoji

    if (Bot < Kamu) {
      user[type] += count * 1
      status = "MENANG"
      emoji = "🌟"
    } else if (Bot > Kamu) {
      user[type] -= count * 1
      stock[type] = (stock[type] || 0) + count * 1
      status = "KALAH"
      emoji = "💀"
    } else {
      let seriBonus = Math.floor(count / 2)
      user[type] += seriBonus
      status = "SERI"
      emoji = "⚖️"
    }

    let resultText = status === "MENANG" ? `Mantap! Lu rampok meja! Dapet *+${toRupiah(count)}* ${type} ${global.rpg.emoticon(type)}` : status === "KALAH" ? `Bandar ketawa! Lu kehilangan *-${toRupiah(count)}* ${type} ${global.rpg.emoticon(type)}` : `Imbang! Lu dapet balik *+${toRupiah(Math.floor(count / 2))}* ${type} ${global.rpg.emoticon(type)}`

    m.reply(`🎲 *ROLL DADU*\n\n🤖 *Bandar:* ${Bot}\n👤 *Lu:* ${Kamu}\n\n${emoji} *${status}!*\n${resultText}`)
  } catch (e) {
    if (moneyDulu > user[type] * 1) user[type] = moneyDulu * 1
    m.reply("Meja judi error, coba lagi ntar.")
  }
}

handler.help = ["judi"]
handler.tags = ["rpg"]
handler.command = /^(judi|bet)$/i
handler.register = true
handler.group = true
handler.rpg = true
export default handler

function number(x = 0) {
  x = parseInt(x)
  return !isNaN(x) && typeof x == "number"
}
