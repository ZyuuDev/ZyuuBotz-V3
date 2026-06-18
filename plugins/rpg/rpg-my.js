import daily from "./rpg-daily.js"
import weekly from "./rpg-weekly.js"
import monthly from "./rpg-monthly.js"
import adventure from "./rpg-adventure.js"
import { msToTime, msToDuration, toRupiah, levelMultiplier } from "../../lib/func.js"
import { xpRange } from "../../lib/levelling.js"

const inventory = {
  others: {
    health: true,
    money: true,
    exp: true,
    limit: true,
  },
  items: {
    health: true,
    money: true,
    exp: true,
    level: true,
    limit: true,
  },
  tools: {
    armor: {
      0: "❌",
      1: "Leather Armor",
      2: "Iron Armor",
      3: "Gold Armor",
      4: "Diamond Armor",
      5: "Emerald Armor",
      6: "Crystal Armor",
      7: "Obsidian Armor",
      8: "Netherite Armor",
      9: "Wither Armor",
      10: "Dragon Armor",
      11: "Hacker Armor",
    },
    sword: {
      0: "❌",
      1: "Wooden Sword",
      2: "Stone Sword",
      3: "Iron Sword",
      4: "Gold Sword",
      5: "Copper Sword",
      6: "Diamond Sword",
      7: "Emerald Sword",
      8: "Obsidian Sword",
      9: "Netherite Sword",
      10: "Samurai Slayer Green Sword",
      11: "Hacker Sword",
    },
    pickaxe: {
      0: "❌",
      1: "Wooden Pickaxe",
      2: "Stone Pickaxe",
      3: "Iron Pickaxe",
      4: "Gold Pickaxe",
      5: "Copper Pickaxe",
      6: "Diamond Pickaxe",
      7: "Emerlad Pickaxe",
      8: "Crystal Pickaxe",
      9: "Obsidian Pickaxe",
      10: "Netherite Pickaxe",
      11: "Hacker Pickaxe",
    },
    fishingrod: true,
  },
  crates: {
    common: true,
    uncommon: true,
    mythic: true,
    legendary: true,
    pet: true,
  },
  pets: {
    horse: 10,
    cat: 10,
    fox: 10,
    dog: 10,
  },
  cooldowns: {
    lastclaim: {
      name: "claim",
      time: daily.cooldown,
    },
    lastweekly: {
      name: "weekly",
      time: weekly.cooldown,
    },
    lastmonthly: {
      name: "monthly",
      time: monthly.cooldown,
    },
    lastadventure: {
      name: "adventure",
      time: adventure.cooldown,
    },
  },
}
let handler = async (m, { conn, senderKey, isPrems }) => {
  let user = global.db.data.users[senderKey]

  let { min, xp, max } = xpRange(user.level, 38)
  let currentXp = user.exp - min
  let neededXp = max - user.exp
  let percent = xp > 0 ? Math.max(0, Math.min(100, Math.floor((currentXp / xp) * 100))) : 0
  let filled = Math.max(0, Math.min(20, Math.round(percent / 5)))
  let bar = "█".repeat(filled) + "░".repeat(20 - filled)
  let bonusNow = Math.round((levelMultiplier(user.level) - 1) * 100)
  let bonusNext = Math.round((levelMultiplier(user.level + 1) - 1) * 100)

  let allUsers = global.db.data.users
  let sorted = Object.keys(allUsers)
    .filter((v) => allUsers[v].level > 0)
    .sort((a, b) => allUsers[b].level - allUsers[a].level)
  let totalPlayers = sorted.length
  let playerRank = sorted.indexOf(senderKey) + 1
  let percentile = totalPlayers > 1 ? Math.floor(((totalPlayers - playerRank) / (totalPlayers - 1)) * 100) : 100

  const caption = `*${await conn.getName(senderKey)}* — ${user.role}

*Level ${toRupiah(user.level)}*
[${bar}] ${percent}%
*${currentXp.toLocaleString("id")}* / *${xp.toLocaleString("id")}* XP
Kurang *${neededXp.toLocaleString("id")}* XP lagi untuk naik level

*Bonus Hadiah RPG:* +${bonusNow}%
*Bonus di level ${user.level + 1}:* +${bonusNext}%
Kamu melebihi *${percentile}%* player

*Status*
▸ Health: ${toRupiah(user.health)}
▸ Energy: ${toRupiah(user.energy)}
▸ Limit: ${isPrems ? "Unlimited" : toRupiah(user.limit)}

*Keuangan*
▸ Money: ${toRupiah(user.money)}
▸ Bank: ${toRupiah(user.bank)}${user.atm ? ` (ATM lv.${toRupiah(user.atm)} | Max ${toRupiah(user.fullatm)})` : ""}

▸ Status: ${isPrems ? "Premium" : "Free"}
▸ Registered: ${user.registered ? "Yes" : "No"}${
    new Date() - user.premiumTime < 0
      ? `
▸ Expired: ${msToTime(user.premiumTime)}
▸ Time Left: ${msToDuration(user.premiumTime - Date.now())}`
      : ""
  }
`.trim()
  await conn.adReply(m.chat, caption, "M Y  I N F O", "", flaImg.getRandom() + "MY INFO", global.config.website, m)
}
handler.help = ["my"]
handler.tags = ["rpg"]
handler.command = /^(my)$/i
handler.register = false
export default handler

const flaImg = [
  "https://flamingtext.com/net-fu/proxy_form.cgi?&imageoutput=true&script=water-logo&script=water-logo&fontsize=90&doScale=true&scaleWidth=800&scaleHeight=500&fontsize=100&fillTextColor=%23000&shadowGlowColor=%23000&backgroundColor=%23000&text=",
  "https://flamingtext.com/net-fu/proxy_form.cgi?&imageoutput=true&script=crafts-logo&fontsize=90&doScale=true&scaleWidth=800&scaleHeight=500&text=",
  "https://flamingtext.com/net-fu/proxy_form.cgi?&imageoutput=true&script=amped-logo&doScale=true&scaleWidth=800&scaleHeight=500&text=",
  "https://www6.flamingtext.com/net-fu/proxy_form.cgi?&imageoutput=true&script=sketch-name&doScale=true&scaleWidth=800&scaleHeight=500&fontsize=100&fillTextType=1&fillTextPattern=Warning!&text=",
  "https://www6.flamingtext.com/net-fu/proxy_form.cgi?&imageoutput=true&script=sketch-name&doScale=true&scaleWidth=800&scaleHeight=500&fontsize=100&fillTextType=1&fillTextPattern=Warning!&fillColor1Color=%23f2aa4c&fillColor2Color=%23f2aa4c&fillColor3Color=%23f2aa4c&fillColor4Color=%23f2aa4c&fillColor5Color=%23f2aa4c&fillColor6Color=%23f2aa4c&fillColor7Color=%23f2aa4c&fillColor8Color=%23f2aa4c&fillColor9Color=%23f2aa4c&fillColor10Color=%23f2aa4c&fillOutlineColor=%23f2aa4c&fillOutline2Color=%23f2aa4c&backgroundColor=%23101820&text=",
]
