import daily from "./rpg-daily.js"
import weekly from "./rpg-weekly.js"
import monthly from "./rpg-monthly.js"
import adventure from "./rpg-adventure.js"
import { checkUser } from "../../lib/checkUser.js"
import { toRupiah } from "../../lib/func.js"
import { getCooldown } from "../../lib/rpgCooldown.js"

let inventory = {
  others: {
    health: true,
    money: true,
    chip: true,
    exp: true,
  },
  items: {
    bibitanggur: true,
    bibitmangga: true,
    bibitpisang: true,
    bibitapel: true,
    bibitjeruk: true,
    anggur: true,
    mangga: true,
    pisang: true,
    apel: true,
    jeruk: true,
    potion: true,
    trash: true,
    wood: true,
    rock: true,
    string: true,
    emerald: true,
    diamond: true,
    gold: true,
    iron: true,
    umpan: true,
    upgrader: true,
    pet: true,
    petfood: true,
    steak: true,
    ayam_goreng: true,
    ribs: true,
    roti: true,
    udang_goreng: true,
    bacon: true,
    gandum: true,
    minyak: true,
    garam: true,
  },
  durabi: {
    sworddurability: true,
    pickaxedurability: true,
    fishingroddurability: true,
    armordurability: true,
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
    fishingrod: {
      0: "❌",
      1: "Wooden Fishingrod",
      2: "Stone Fishingrod",
      3: "Iron Fishingrod",
      4: "Gold Fishingrod",
      5: "Copper Fishingrod",
      6: "Diamond Fishingrod",
      7: "Emerald Fishingrod",
      8: "Crystal Fishingrod",
      9: "Obsidian Fishingrod",
      10: "God Fishingrod",
      11: "Hacker Fishingrod",
    },
  },
  crates: {
    common: true,
    uncommon: true,
    mythic: true,
    legendary: true,
  },
  pets: {
    horse: 10,
    cat: 10,
    fox: 10,
    dog: 10,
    robo: 10,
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
let handler = async (m, { senderKey, conn }) => {
  let who = m.mentionedJid && m.mentionedJid[0] ? m.mentionedJid[0] : m.fromMe ? conn.user.jid : senderKey

  const quotedKey = await checkUser(conn, who)

  let user = global.db.data.users[quotedKey]

  if (!(quotedKey in global.db.data.users)) return m.reply(`User ${quotedKey} not in database`)

  // Removed heavy database sorting. Ranks should be viewed using a dedicated leaderboard command.
  const devs = global.config.owner.filter(([_, __, isDeveloper]) => isDeveloper).map(([num]) => num.replace(/\D/g, "") + "@s.whatsapp.net")
  const nonDevs = global.config.owner.filter(([_, __, isDeveloper]) => !isDeveloper).map(([num]) => num.replace(/\D/g, "") + "@s.whatsapp.net")
  const jadibotOwner = Object.values(global.db.data.bots.jadibot).map((v) => v.owner.replace(/[^0-9]/g, "") + "@s.whatsapp.net")

  const isMods = devs.includes(senderKey)
  const isOwner = this?.__isSubBot || m.fromMe || isMods || nonDevs.includes(senderKey) || jadibotOwner.includes(senderKey)

  const isPrems = isOwner || Date.now() < (global.db.data.users[senderKey] || { premiumTime: 0 }).premiumTime

  const bot = global.db.data.bots
  let activeItemsCrypto = Object.entries(bot.invest.item)
    .filter(([key, val]) => val.suspend === false)
    .map(([key]) => key)
  let activeItemsSaham = Object.entries(bot.saham.item)
    .filter(([key, val]) => val.suspend === false)
    .map(([key]) => key)

  let limit = isPrems ? "Unlimited" : toRupiah(user.limit)
  let tools = Object.keys(inventory.tools)
    .map((v) => user[v] && `*${global.rpg.emoticon(v)} ${v}:* ${typeof inventory.tools[v] === "object" ? inventory.tools[v][user[v]?.toString()] : `Level(s) ${toRupiah(user[v])}`}`)
    .filter((v) => v)
    .join("\n")
    .trim()
  let items = Object.keys(inventory.items)
    .map((v) => user[v] && `*${global.rpg.emoticon(v)} ${v}:* ${toRupiah(user[v])}`)
    .filter((v) => v)
    .join("\n")
    .trim()
  let crates = Object.keys(inventory.crates)
    .map((v) => user[v] && `*${global.rpg.emoticon(v)} ${v}:* ${toRupiah(user[v])}`)
    .filter((v) => v)
    .join("\n")
    .trim()
  let pets = Object.keys(inventory.pets)
    .map((v) => user[v] && `*${global.rpg.emoticon(v)} ${v}:* ${user[v] >= inventory.pets[v] ? "Max Levels" : `Level(s) ${toRupiah(user[v])}`}`)
    .filter((v) => v)
    .join("\n")
    .trim()
  let cooldowns = Object.entries(inventory.cooldowns)
    .map(([cd, { name, time }]) => cd in user && `*✧ ${name}*: ${new Date() - user[cd] >= getCooldown(time, user) ? "✅" : "❌"}`)
    .filter((v) => v)
    .join("\n")
    .trim()
  let crypto = Object.entries(user.invest)
    .filter((v) => v[1].stock != 0 && activeItemsCrypto.includes(v[0]))
    .map((v) => `*${bot.invest.item[v[0]].symbol} ${v[0]}:* ${toRupiah(v[1].stock)}`)
    .join("\n")
    .trim()
  let saham = Object.entries(user.saham)
    .filter((v) => v[1].stock != 0 && activeItemsSaham.includes(v[0]))
    .map((v) => `*${bot.saham.item[v[0]].symbol} ${v[0]}:* ${toRupiah(v[1].stock / 100)}`)
    .join("\n")
    .trim()
  let caption = `
🧑🏻‍🏫 user: *${await conn.getName(quotedKey)}* ${
    user.level
      ? `
➠ ${global.rpg.emoticon("level")} level: ${toRupiah(user.level)}`
      : ""
  } ${
    user.limit
      ? `
➠ ${global.rpg.emoticon("limit")} limit: ${limit}`
      : ""
  }
${Object.keys(inventory.others)
  .map((v) => user[v] && `➠ ${global.rpg.emoticon(v)} ${v}: ${toRupiah(user[v])}`)
  .filter((v) => v)
  .join("\n")} ${
    crypto
      ? `

*List Crypto* :
${crypto}`
      : ""
  } ${
    saham
      ? `

*List Saham* : 
${saham}`
      : ""
  } ${
    tools
      ? `

*List Tools* :
${tools}`
      : ""
  }${
    items
      ? `

*List Items* :
${items}`
      : ""
  }${
    crates
      ? `

*List Crates* :
${crates}`
      : ""
  }${
    pets
      ? `

*List Pets* :
${pets}`
      : ""
  }${
    cooldowns
      ? `

*List Achievement* :
Gunakan perintah .leaderboard untuk melihat peringkat.
♻️ *Collect Rewards* :
${cooldowns}`
      : ""
  }
*✧ Dungeon: ${user.lastdungeon == 0 ? "✅" : "❌"}*
*✧ Mining: ${user.lastmining == 0 ? "✅" : "❌"}*
`.trim()
  conn.adReply(m.chat, caption, "I N V E N T O R Y", "", flaImg.getRandom() + "INVENTORY", global.config.website, m)
}
handler.help = ["inventory"]
handler.tags = ["rpg"]
handler.command = /^(inv(entory)?|bal(ance)?|money|e?xp)$/i

handler.register = true
handler.group = true
handler.rpg = true

export default handler

const flaImg = [
  "https://flamingtext.com/net-fu/proxy_form.cgi?&imageoutput=true&script=water-logo&script=water-logo&fontsize=90&doScale=true&scaleWidth=800&scaleHeight=500&fontsize=100&fillTextColor=%23000&shadowGlowColor=%23000&backgroundColor=%23000&text=",
  "https://flamingtext.com/net-fu/proxy_form.cgi?&imageoutput=true&script=crafts-logo&fontsize=90&doScale=true&scaleWidth=800&scaleHeight=500&text=",
  "https://flamingtext.com/net-fu/proxy_form.cgi?&imageoutput=true&script=amped-logo&doScale=true&scaleWidth=800&scaleHeight=500&text=",
  "https://www6.flamingtext.com/net-fu/proxy_form.cgi?&imageoutput=true&script=sketch-name&doScale=true&scaleWidth=800&scaleHeight=500&fontsize=100&fillTextType=1&fillTextPattern=Warning!&text=",
  "https://www6.flamingtext.com/net-fu/proxy_form.cgi?&imageoutput=true&script=sketch-name&doScale=true&scaleWidth=800&scaleHeight=500&fontsize=100&fillTextType=1&fillTextPattern=Warning!&fillColor1Color=%23f2aa4c&fillColor2Color=%23f2aa4c&fillColor3Color=%23f2aa4c&fillColor4Color=%23f2aa4c&fillColor5Color=%23f2aa4c&fillColor6Color=%23f2aa4c&fillColor7Color=%23f2aa4c&fillColor8Color=%23f2aa4c&fillColor9Color=%23f2aa4c&fillColor10Color=%23f2aa4c&fillOutlineColor=%23f2aa4c&fillOutline2Color=%23f2aa4c&backgroundColor=%23101820&text=",
]
