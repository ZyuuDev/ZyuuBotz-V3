import fs from "fs"
import canvafy from "canvafy"
import { toRupiah, capitalize, isNumber } from "../../lib/func.js"
import uploadFile from "../../lib/uploadFile.js"

const leaderboards = ["atm", "level", "exp", "money", "iron", "gold", "diamond", "emerald", "trash", "potion", "wood", "rock", "string", "umpan", "petfood", "common", "uncommon", "mythic", "legendary", "pet", "bank", "chip", "skata", "donasi", "deposit", "garam", "minyak", "gandum", "steak", "ayam_goreng", "ribs", "roti", "udang_goreng", "bacon"]

leaderboards.sort((a, b) => a.localeCompare(b))

const handler = async (m, { senderKey, conn, data, args, participants, usedPrefix, command }) => {
  const users = Object.entries(global.db.data.users).map(([key, value]) => {
    return {
      ...value,
      jid: key,
    }
  })
  const leaderboard = leaderboards.filter((v) => v && users.filter((user) => user && user[v]).length)
  const type = (args[0] || "").toLowerCase()
  const getPage = (item) => Math.ceil(users.filter((user) => user && user[item]).length / 5)
  const wrong = `🔖 type list :
${leaderboard
  .map((v) =>
    `
⮕ ${global.rpg.emoticon(v)} - ${v}
`.trim(),
  )
  .join("\n")}
––––––––––––––––––––––––
💁🏻‍♂ tip :
⮕ to view different leaderboard:
${usedPrefix}${command} [type]
★ Example:
${usedPrefix}${command} legendary`.trim()
  if (!leaderboard.includes(type)) return conn.adReply(m.chat, "*––––『 𝙻𝙴𝙰𝙳𝙴𝚁𝙱𝙾𝙰𝚁𝙳 』––––*\n" + wrong, "L E A D E R B O A R D", "", flaImg.getRandom() + "LEADERBOARD", global.config.website, m)
  const page = isNumber(args[1]) ? Math.min(Math.max(parseInt(args[1]), 0), getPage(type)) : 0
  const sortedItem = users.map(toNumber(type)).sort(sort(type))
  const userItem = sortedItem.map(enumGetKey)
  const pp = async (who) => await conn.getProfileImage(who)
  const dataUser = await Promise.all(
    sortedItem.slice(page * 5, page * 5 + 5).map(async (user, i) => {
      return {
        top: i + 1,
        avatar: await pp(user.jid),
        tag: await conn.getName(user.jid),
        score: parseInt(user[type]),
      }
    }),
  )
  const imageUrl = await uploadFile(fs.readFileSync("./media/leaderboard.jpg"))
  const imageLb = await topRank(type, imageUrl, dataUser)

  const leaderboardLines = await Promise.all(
    sortedItem.slice(page * 5, page * 5 + 5).map(async (user, i) => {
      const name = await conn.getName(user.jid)
      const isInGroup = participants.some((p) => (p.phoneNumber || p.id) === conn.decodeJid((p.phoneNumber || p.id).endsWith("@s.whatsapp.net") ? user.jid : user.lid))
      return `${i + 1 + page * 5}.*﹙${toRupiah(user[type])}﹚*- ${isInGroup ? `${name} \nwa.me/` : "from other group\n @"}${user.jid.split`@`[0]}`
    }),
  )

  const text = `
🏆 rank: ${toRupiah(userItem.indexOf(senderKey) + 1)} out of ${toRupiah(userItem.length)}

                *• ${global.rpg.emoticon(type)} ${type} •*

${leaderboardLines.join(`\n\n`)}
`.trim()
  await conn.sendFile(m.chat, imageLb, "", text, m, false, { contextInfo: { mentionedJid: conn.parseMention(text) } })
}
handler.help = ["leaderboard"]
handler.tags = ["xp"]
handler.command = /^(leaderboard|lb)$/i
handler.register = true
handler.group = true
handler.rpg = true
export default handler

function sort(property, ascending = true) {
  if (property) return (...args) => args[ascending & 1][property] - args[!ascending & 1][property]
  else return (...args) => args[ascending & 1] - args[!ascending & 1]
}

function toNumber(property, _default = 0) {
  if (property)
    return (a, i, b) => {
      return { ...b[i], [property]: a[property] === undefined ? _default : a[property] }
    }
  else return (a) => (a === undefined ? _default : a)
}

function enumGetKey(a) {
  return a.jid
}

const flaImg = [
  "https://flamingtext.com/net-fu/proxy_form.cgi?&imageoutput=true&script=water-logo&script=water-logo&fontsize=90&doScale=true&scaleWidth=800&scaleHeight=500&fontsize=100&fillTextColor=%23000&shadowGlowColor=%23000&backgroundColor=%23000&text=",
  "https://flamingtext.com/net-fu/proxy_form.cgi?&imageoutput=true&script=crafts-logo&fontsize=90&doScale=true&scaleWidth=800&scaleHeight=500&text=",
  "https://flamingtext.com/net-fu/proxy_form.cgi?&imageoutput=true&script=amped-logo&doScale=true&scaleWidth=800&scaleHeight=500&text=",
  "https://www6.flamingtext.com/net-fu/proxy_form.cgi?&imageoutput=true&script=sketch-name&doScale=true&scaleWidth=800&scaleHeight=500&fontsize=100&fillTextType=1&fillTextPattern=Warning!&text=",
  "https://www6.flamingtext.com/net-fu/proxy_form.cgi?&imageoutput=true&script=sketch-name&doScale=true&scaleWidth=800&scaleHeight=500&fontsize=100&fillTextType=1&fillTextPattern=Warning!&fillColor1Color=%23f2aa4c&fillColor2Color=%23f2aa4c&fillColor3Color=%23f2aa4c&fillColor4Color=%23f2aa4c&fillColor5Color=%23f2aa4c&fillColor6Color=%23f2aa4c&fillColor7Color=%23f2aa4c&fillColor8Color=%23f2aa4c&fillColor9Color=%23f2aa4c&fillColor10Color=%23f2aa4c&fillOutlineColor=%23f2aa4c&fillOutline2Color=%23f2aa4c&backgroundColor=%23101820&text=",
]

async function topRank(message, image, data) {
  const top = await new canvafy.Top()
    .setOpacity(0.6)
    .setScoreMessage(capitalize(message) + ":")
    .setabbreviateNumber(true)
    .setBackground("image", image)
    .setColors({ box: "#212121", username: "#ffffff", score: "#ffffff", firstRank: "#f7c716", secondRank: "#9e9e9e", thirdRank: "#94610f" })
    .setUsersData(data)
    .build()

  return top
}
