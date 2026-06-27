import { toRupiah, delay } from "../../lib/func.js"

let handler = async (m, { senderKey, conn, participants }) => {
  conn.fight = conn.fight || {}
  let user = global.db.data.users[senderKey]
  const name = await conn.getName(senderKey)

  if (conn.fight[senderKey]) return m.reply(`Kamu masih bertarung di dalam Arena! Tuntaskan pertarungan dahulu.`)

  let users = participants.map((u) => u.id)
  let lawan = users[Math.floor(Math.random() * users.length)]

  let attempts = 0
  while ((typeof global.db.data.users[lawan] == "undefined" || lawan == senderKey) && attempts < 10) {
    lawan = users[Math.floor(Math.random() * users.length)]
    attempts++
  }
  if (!global.db.data.users[lawan] || lawan == senderKey) {
    return m.reply("Kamu tidak menemukan lawan yang sepadan di grup ini yang bisa ditantang.")
  }

  const nameLawan = await conn.getName(lawan)
  let userLawan = global.db.data.users[lawan]

  m.reply(`⚔️ *ARENA MATCH* ⚔️\n*${name}* (level ${user.level}) menantang *${nameLawan}* (level ${userLawan.level}).\n\nMengunci gerbang arena... Pertarungan akan segera berlangsung secara ketat!`)
  conn.fight[senderKey] = true

  await delay(4000)
  m.reply(`*${name}* 👊💥 menerjang maju menembus pertahanan lawan dengan brutal!`)
  await delay(3000)
  m.reply(`*${nameLawan}* 🛡️ menangkis sekuat tenaga dan melancarkan serangan balasan!`)
  await delay(3000)

  let pointPemain = 0
  let pointLawan = 0

  let powerPemain = user.level + Math.random() * 5
  if (user.skill === "swordmaster") powerPemain *= 1.2
  if (user.skill === "magicswordmaster") powerPemain *= 1.35

  let powerLawan = userLawan.level + Math.random() * 5

  for (let i = 0; i < 5; i++) {
    if (Math.random() * powerPemain > Math.random() * powerLawan) pointPemain += 1
    else pointLawan += 1
  }

  if (user.skill === "archer" && pointPemain < pointLawan && Math.random() < 0.2) {
    pointPemain = pointLawan // Evade losing
    m.reply(`🍃 *EVADE (Archer)*\nInsting memanahmu aktif, kamu menghindari serangan telak lawan yang seharusnya mematikan skor!`)
  }

  let head = `⚔️ *PERTARUNGAN SELESAI* ⚔️\nSkor: *${name}* [${pointPemain}] - [${pointLawan}] *${nameLawan}*\n\n`

  if (pointPemain > pointLawan) {
    let hadiah = (pointPemain - pointLawan) * 25000
    let expHadiah = 0
    if (user.skill === "witch") expHadiah = 15000

    user.money += hadiah
    user.limit += 1
    if (expHadiah > 0) user.exp += expHadiah

    let bonusText = user.skill === "witch" ? `\n🔮 *WITCH BUFF!* Kamu dapet tambahan ${toRupiah(expHadiah)} EXP!` : ""
    if (user.skill === "magicswordmaster") {
      user.health -= 10
      bonusText += `\n🩸 *RECOIL!* Kekuatan besar MSwordmaster ngurangin -10 HP mu.`
    }

    m.reply(`${head}*Kamu Menang!* 🎉\nSaking gesitnya gerakanmu, ${nameLawan} pingsan dan kamu memenangkan pertandingan *${alasanMenang[getRandom(0, alasanMenang.length - 1)]}*\n\n🎁 Hadiah memenangkan arena: ${toRupiah(hadiah)} Money\n➕ +1 Limit${bonusText}`)
  } else if (pointPemain < pointLawan) {
    let denda = (pointLawan - pointPemain) * 20000
    user.money -= denda
    user.limit += 1
    m.reply(`${head}*Kamu Kalah!* 💀\nLawan menghajarmu tanpa ampun, kamu dirujuk keluar ring karena *${alasanKalah[getRandom(0, alasanKalah.length - 1)]}*\n\n📉 Uang hilang jatuh di ring sebesar: ${toRupiah(denda)} Money\n➕ +1 Limit`)
  } else {
    m.reply(`${head}*SERI BERAT!* 🤝\nKalian berdua terkapar di tanah kehabisan tenaga. Sama-sama babak belur, tidak ada yang menang.`)
  }

  delete conn.fight[senderKey]
}
handler.help = ["fighting"]
handler.tags = ["rpg"]
handler.command = /^(fight(ing)?)$/i
handler.register = true
handler.group = true
handler.rpg = true
handler.energy = 5
export default handler

function getRandom(min, max) {
  min = Math.ceil(min)
  max = Math.floor(max)
  return Math.floor(Math.random() * (max - min + 1)) + min
}

let alasanKalah = ["Kurang lincah menghindar", "Salah prediksi pola serang", "Kurang asupan gizi", "Terkena critical telak", "Mata berdebu di tengah laga"]
let alasanMenang = ["Bebas bermanuver taktis", "Menghindar secepat kilat", "Pukulan super akurat", "Fokus penuh", "Mendaratkan uppercut mematikan"]
