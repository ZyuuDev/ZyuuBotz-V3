import fs from "fs"
import fetch from "node-fetch"
import canvafy from "canvafy"
import { toRupiah, capitalize, isNumber } from "../../lib/func.js"

const leaderboards = ["atm", "level", "exp", "money", "iron", "gold", "diamond", "emerald", "trash", "potion", "wood", "rock", "string", "umpan", "petfood", "common", "uncommon", "mythic", "legendary", "pet", "bank", "chip", "skata", "donasi", "deposit", "garam", "minyak", "gandum", "steak", "ayam_goreng", "ribs", "roti", "udang_goreng", "bacon"]

leaderboards.sort((a, b) => a.localeCompare(b))

const leaderboardBg = fs.readFileSync("./media/leaderboard.jpg")
const defaultAvatar = fs.readFileSync("./src/avatar_contact.png")

const handler = async (m, { senderKey, conn, args, participants, usedPrefix, command }) => {
  const type = (args[0] || "").toLowerCase()
  if (!leaderboards.includes(type)) {
    const wrong = `🔖 type list :\n${leaderboards.map((v) => `⮕ ${global.rpg.emoticon(v)} - ${v}`).join("\n")}\n––––––––––––––––––––––––\n💁🏻‍♂ tip :\n⮕ to view different leaderboard:\n${usedPrefix}${command} [type]\n★ Example:\n${usedPrefix}${command} legendary`
    return conn.adReply(m.chat, "*––––『 𝙻𝙴𝙰𝙳𝙴𝚁𝙱𝙾𝙰𝚁𝙳 』––––*\n" + wrong, "L E A D E R B O A R D", "", flaImg.getRandom() + "LEADERBOARD", global.config.website, m)
  }

  const allUsers = global.db?.data?.users || {}
  const usersWithType = []
  for (const [jid, val] of Object.entries(allUsers)) {
    if (val && typeof val[type] === "number" && val[type] > 0) {
      usersWithType.push({ jid, score: val[type], lid: val.lid })
    }
  }
  usersWithType.sort((a, b) => b.score - a.score)

  const maxPage = Math.max(Math.ceil(usersWithType.length / 5) - 1, 0)
  const page = isNumber(args[1]) ? Math.min(Math.max(parseInt(args[1]), 0), maxPage) : 0
  const topFive = usersWithType.slice(page * 5, page * 5 + 5)
  const participantIds = new Set((participants || []).map((p) => p.phoneNumber || p.id))

  const resolvedUsers = await Promise.all(
    topFive.map(async (user, i) => {
      const [avatar, name] = await Promise.all([
        getUserAvatar(conn, user.jid),
        conn.getName(user.jid),
      ])
      const userLidOrJid = conn.decodeJid(user.jid.endsWith("@s.whatsapp.net") ? user.jid : user.lid || user.jid)
      const isInGroup = participantIds.has(userLidOrJid)
      return {
        top: i + 1 + page * 5,
        avatar,
        tag: name || user.jid.split("@")[0],
        score: parseInt(user.score),
        name: name || user.jid.split("@")[0],
        isInGroup,
        jid: user.jid,
      }
    }),
  )

  const imageLb = await topRank(type, leaderboardBg, resolvedUsers)
  const leaderboardLines = resolvedUsers.map((user) => {
    return `${user.top}.*﹙${toRupiah(user.score)}﹚*- ${user.isInGroup ? `${user.name} \nwa.me/` : "from other group\n @"}${user.jid.split("@")[0]}`
  })

  const userRank = usersWithType.findIndex((u) => u.jid === senderKey) + 1
  const rankStr = userRank > 0 ? toRupiah(userRank) : "-"

  const text = `
🏆 rank: ${rankStr} out of ${toRupiah(usersWithType.length)}

                *• ${global.rpg.emoticon(type)} ${type} •*

${leaderboardLines.join("\n\n")}
`.trim()
  await conn.sendFile(m.chat, imageLb, "leaderboard.png", text, m, false, { contextInfo: { mentionedJid: conn.parseMention(text) } })
}

handler.help = ["leaderboard"]
handler.tags = ["xp"]
handler.command = /^(leaderboard|lb)$/i
handler.register = true
handler.group = true
handler.rpg = true
export default handler

async function getUserAvatar(conn, jid) {
  try {
    const pUrl = await Promise.race([
      conn.profilePictureUrl(jid).catch(() => null),
      new Promise((res) => setTimeout(() => res(null), 1200)),
    ])
    if (pUrl) {
      const imgBuffer = await Promise.race([
        fetch(pUrl).then((r) => r.arrayBuffer()).then((ab) => Buffer.from(ab)).catch(() => null),
        new Promise((res) => setTimeout(() => res(null), 1500)),
      ])
      if (imgBuffer) return imgBuffer
    }
  } catch (e) {
    console.error(e)
  }
  return defaultAvatar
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
