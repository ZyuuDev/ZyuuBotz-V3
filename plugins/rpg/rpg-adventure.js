import fetch from "node-fetch"
import { toRupiah, msToDuration, scaleReward } from "../../lib/func.js"
import { getCooldown } from "../../lib/rpgCooldown.js"

const baseCooldown = 300000 // 5 minutes

let ct = [
  "AF",
  "AX",
  "AL",
  "DZ",
  "AS",
  "AD",
  "AO",
  "AI",
  "AQ",
  "AG",
  "AR",
  "AM",
  "AW",
  "AU",
  "AT",
  "AZ",
  "BS",
  "BH",
  "BD",
  "BB",
  "BY",
  "BE",
  "BZ",
  "BJ",
  "BM",
  "BT",
  "BO",
  "BQ",
  "BA",
  "BW",
  "BV",
  "BR",
  "IO",
  "BN",
  "BG",
  "BF",
  "BI",
  "KH",
  "CM",
  "CA",
  "CV",
  "KY",
  "CF",
  "TD",
  "CL",
  "CN",
  "CX",
  "CC",
  "CO",
  "KM",
  "CG",
  "CD",
  "CK",
  "CR",
  "CI",
  "HR",
  "CU",
  "CW",
  "CY",
  "CZ",
  "DK",
  "DJ",
  "DM",
  "DO",
  "EC",
  "EG",
  "SV",
  "GQ",
  "ER",
  "EE",
  "ET",
  "FK",
  "FO",
  "FJ",
  "FI",
  "FR",
  "GF",
  "PF",
  "TF",
  "GA",
  "GM",
  "GE",
  "DE",
  "GH",
  "GI",
  "GR",
  "GL",
  "GD",
  "GP",
  "GU",
  "GT",
  "GG",
  "GN",
  "GW",
  "GY",
  "HT",
  "HM",
  "VA",
  "HN",
  "HK",
  "HU",
  "IS",
  "IN",
  "ID",
  "IR",
  "IQ",
  "IE",
  "IM",
  "IL",
  "IT",
  "JM",
  "JP",
  "JE",
  "JO",
  "KZ",
  "KE",
  "KI",
  "KP",
  "KR",
  "XK",
  "KW",
  "KG",
  "LA",
  "LV",
  "LB",
  "LS",
  "LR",
  "LY",
  "LI",
  "LT",
  "LU",
  "MO",
  "MK",
  "MG",
  "MW",
  "MY",
  "MV",
  "ML",
  "MT",
  "MH",
  "MQ",
  "MR",
  "MU",
  "YT",
  "MX",
  "FM",
  "MD",
  "MC",
  "MN",
  "ME",
  "MS",
  "MA",
  "MZ",
  "MM",
  "NA",
  "NR",
  "NP",
  "NL",
  "AN",
  "NC",
  "NZ",
  "NI",
  "NE",
  "NG",
  "NU",
  "NF",
  "MP",
  "NO",
  "OM",
  "PK",
  "PW",
  "PS",
  "PA",
  "PG",
  "PY",
  "PE",
  "PH",
  "PN",
  "PL",
  "PT",
  "PR",
  "QA",
  "RS",
  "RE",
  "RO",
  "RU",
  "RW",
  "BL",
  "SH",
  "KN",
  "LC",
  "MF",
  "PM",
  "VC",
  "WS",
  "SM",
  "ST",
  "SA",
  "SN",
  "CS",
  "SC",
  "SL",
  "SG",
  "SX",
  "SK",
  "SI",
  "SB",
  "SO",
  "ZA",
  "GS",
  "SS",
  "ES",
  "LK",
  "SD",
  "SR",
  "SJ",
  "SZ",
  "SE",
  "CH",
  "SY",
  "TW",
  "TJ",
  "TZ",
  "TH",
  "TL",
  "TG",
  "TK",
  "TO",
  "TT",
  "TN",
  "TR",
  "XT",
  "TM",
  "TC",
  "TV",
  "UG",
  "UA",
  "AE",
  "GB",
  "US",
  "UM",
  "UY",
  "UZ",
  "VU",
  "VE",
  "VN",
  "VG",
  "VI",
  "WF",
  "EH",
  "YE",
  "ZM",
  "ZW",
]

let handler = async (m, { senderKey, conn, usedPrefix }) => {
  let user = global.db.data.users[senderKey]
  let cooldown = getCooldown(baseCooldown, user)
  let timePassed = new Date() - user.lastadventure

  if (user.health < 60) return m.reply(`❤️ Darah lu kritis banget (<60)!\nHeal dulu sana pakai ${usedPrefix}heal sebelum mati konyol waktu adventure.`)
  if (timePassed < cooldown) return m.reply(`Lu masih ngos-ngosan habis adventure terakhir.\n⏱️ Tunggu ${msToDuration(cooldown - timePassed)} lagi.`)

  let destName = "Goa Misterius"
  let destCap = "Hutan Belantara"
  let coordLink = `https://static-maps.yandex.ru/1.x/?lang=id-ID&ll=106.8227,-6.1751&z=12&l=map&size=600,300`

  try {
    let ac = new AbortController()
    let timeout = setTimeout(() => ac.abort(), 2000) // Max 2 seconds for worldbank
    let ke = await fetch(`https://api.worldbank.org/v2/country/${ct[Math.floor(Math.random() * ct.length)]}?format=json`, { signal: ac.signal })
    let kt = await ke.json()
    clearTimeout(timeout)

    if (kt[1] && kt[1][0]) {
      destName = kt[1][0].name
      destCap = kt[1][0].capitalCity || "-"
      if (kt[1][0].longitude && kt[1][0].latitude) {
        coordLink = `https://static-maps.yandex.ru/1.x/?lang=id-ID&ll=${kt[1][0].longitude},${kt[1][0].latitude}&z=12&l=map&size=600,300`
      }
    }
  } catch (e) {
    // If API fails, safely fails back to Goa Misterius, no big deal, players won't even notice.
  }

  let rewards = reward(user, user.level)
  let text = `🏕️ *ADVENTURE SUMMARY*\nLu nekat bertualang ke pelosok *${destName}* (${destCap}). Di perjalanan, lu sempet kena serangan buas dan durasi armor berkurang!\n\n*—[ KERUSAKAN BARANG & HP ]—*`

  for (const lost in rewards.lost) {
    if (user[lost] !== undefined) {
      const total = rewards.lost[lost][Math.floor(Math.random() * rewards.lost[lost].length)]
      user[lost] -= total
      if (total > 0) text += `\n💔 ${global.rpg.emoticon(lost)}${lost}: -${toRupiah(total)}`
    }
  }

  text += "\n\n*—[ LOOT YANG DIDAPET ]—*"
  for (const rewardItem in rewards.reward) {
    if (rewardItem in user) {
      const rewArr = rewards.reward[rewardItem]
      let total = 0
      if (Array.isArray(rewArr)) {
        total = rewArr[Math.floor(Math.random() * rewArr.length)]
      } else {
        total = rewArr // Single number
      }

      user[rewardItem] += total
      if (total > 0) text += `\n🎒 ${global.rpg.emoticon(rewardItem)}${rewardItem.toUpperCase()}: +${toRupiah(total)}`
    }
  }

  user.lastadventure = new Date() * 1
  await conn.adReply(m.chat, text, "A D V E N T U R E", "", coordLink, global.config.website, m)
}

handler.help = ["adventure"]
handler.tags = ["rpg"]
handler.command = /^adv(entur(es?)?)?$/i
handler.register = true
handler.group = true
handler.rpg = true
handler.energy = 5

export default handler

function reward(user = {}, level = 0) {
  let rewards = {
    reward: {
      money: scaleReward(1000 + Math.floor(Math.random() * 500), level),
      exp: scaleReward(8000 + Math.floor(Math.random() * 2000), level),
      trash: scaleReward(Math.floor(Math.random() * 100), level),
      potion: [0, 0, 1, 0, 2],
      rock: [0, 1, 0, 2, 3],
      wood: [1, 2, 0, 3, 0],
      string: [0, 1, 0, 2, 0],
      common: [0, 1, 0, 2, 1],
      uncommon: [0, 0, 1, 0, 0],
      mythic: [0, 0, 0, 0, 0, 1, 0, 0, 0], // very hard
      legendary: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0], // extremely hard
      emerald: [0, 0, 0, 1, 0],
      petToken: [0, 0, 0, 0, 1],
      iron: [0, 1, 0, 0, 2],
      gold: [0, 0, 1, 0, 0],
      diamond: [0, 0, 0, 0, 1, 0, 0, 2],
    },
    lost: {
      health: [10, 12, 15, 20, 25],
      armordurability: [(15 - (user.armor || 0)) * 7, (12 - (user.armor || 0)) * 5, 0],
    },
  }
  return rewards
}
