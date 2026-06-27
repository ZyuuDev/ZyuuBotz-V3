import { getCooldown } from "../../lib/rpgCooldown.js"
import { scaleReward, toRupiah } from "../../lib/func.js"
import fs from "fs"

let handler = async (m, { senderKey, conn, text }) => {
  let monsters = [
    { area: 1, name: "Goblin" },
    { area: 1, name: "Slime" },
    { area: 1, name: "Wolf" },
    { area: 2, name: "Nymph" },
    { area: 2, name: "Skeleton" },
    { area: 2, name: "Wolf" },
    { area: 3, name: "Baby Demon" },
    { area: 3, name: "Ghost" },
    { area: 3, name: "Zombie" },
    { area: 4, name: "Imp" },
    { area: 4, name: "Witch" },
    { area: 4, name: "Zombie" },
    { area: 5, name: "Ghoul" },
    { area: 5, name: "Giant Scorpion" },
    { area: 5, name: "Unicorn" },
    { area: 6, name: "Baby Robot" },
    { area: 6, name: "Sorcerer" },
    { area: 6, name: "Unicorn" },
    { area: 7, name: "Cecaelia" },
    { area: 7, name: "Giant Piranha" },
    { area: 7, name: "Mermaid" },
    { area: 8, name: "Giant Crocodile" },
    { area: 8, name: "Nereid" },
    { area: 8, name: "Mermaid" },
    { area: 9, name: "Demon" },
    { area: 9, name: "Harpy" },
    { area: 9, name: "Killer Robot" },
    { area: 10, name: "Dullahan" },
    { area: 10, name: "Manticore" },
    { area: 10, name: "Killer Robot" },
    { area: 11, name: "Baby Dragon" },
    { area: 11, name: "Young Dragon" },
    { area: 11, name: "Scaled Baby Dragon" },
    { area: 12, name: "Kid Dragon" },
    { area: 12, name: "Not so young Dragon" },
    { area: 12, name: "Scaled Kid Dragon" },
    { area: 13, name: "Definitely not so young Dragon" },
    { area: 13, name: "Teen Dragon" },
    { area: 13, name: "Scaled Teen Dragon" },
  ]

  let player = global.db.data.users[senderKey]
  let cooldown = getCooldown(120000, player) // 2 menit
  let timeSinceLastHunt = new Date() - player.lasthunt

  if (timeSinceLastHunt > cooldown) {
    let areaMonster = monsters[Math.floor(Math.random() * monsters.length)]
    let monsterName = areaMonster.name.toUpperCase()
    let coins = scaleReward(Math.floor(Math.random() * 401), player.level)
    let exp = scaleReward(Math.floor(Math.random() * 601), player.level)
    let sum = 82
    let damage = player.sword * 5 + player.armor * 5 - sum

    if (player.skill === "swordmaster") damage += 20 // Plus indicates less damage taken
    if (player.skill === "magicswordmaster") damage += 35

    damage = damage < 0 ? Math.abs(damage) : 0

    let isEvade = false
    if (player.skill === "archer" && Math.random() < 0.2) {
      damage = 0
      isEvade = true
    }

    player.health -= damage
    player.lasthunt = new Date().getTime()

    if (player.health < 0) {
      if (player.skill === "necromancer") {
        player.health = 30 // Revive with 30 HP
        m.reply(`💀 *NECROMANCER REVIVE!*\nKamu diremukkan oleh *${monsterName}*, tapi kekuatan sihir gelap membangkitkan ragamu dari kamatian (Restored 30 HP). Pertarungan berlanjut!`)
      } else {
        player.health = 100
        player.level = Math.max(0, player.level - 1)
        let deathMessage = `💀 *@${senderKey.split("@")[0]}* TEWAS!\nKamu diremukkan oleh *${monsterName}* saat berburu.`
        if (player.level > 0) {
          deathMessage += `\n📉 Level Anda Turun 1 Karena Kematian Ini!`
        }
        return m.reply(deathMessage)
      }
    }

    player.money += coins
    player.exp += exp

    let bonusText = ""
    if (isEvade) bonusText += "\n🏹 *Evade!* Kecepatan Archer menghindari damage musuh (0 HP lost)!"
    if (player.skill === "witch") {
      exp = Math.floor(exp * 1.5)
      bonusText += "\n🔮 *Mystic Knowledge!* Witch Exp ter-buff +50%!"
    }
    if (player.skill === "magicswordmaster") {
      player.health -= 10
      bonusText += "\n🩸 *Blood Sacrifice!* MSwordmaster recoil (-10 HP)."
    }

    // 10% chance for rare drop
    if (Math.random() < 0.1) {
      let rareDrops = ["diamond", "emerald", "gold"]
      let item = rareDrops[Math.floor(Math.random() * rareDrops.length)]
      player[item] = (player[item] || 0) + 1
      bonusText = `\n🎁 *RARE DROP!* Menemukan 1x ${global.rpg.emoticon(item)} ${item} di sarang monster!`
    }

    let message = `⚔️ *@${senderKey.split("@")[0]}* Bertarung melawan *${monsterName}*!\n\nSetelah pertarungan sengit:\n➕ ${toRupiah(coins)} Coins\n➕ ${toRupiah(exp)} XP${bonusText}\n\n🩸 Darah Berkuran: -${damage} HP\n❤️ Sisa Darah Kamu: ${player.health}/100`
    await conn.adReply(m.chat, message, "H U N T I N G", "", fs.readFileSync("./media/rpg_hunting.jpg"), global.config.website, m)
  } else {
    let remainingTimestamp = cooldown - timeSinceLastHunt
    let remainingMinutes = formatMinutes(remainingTimestamp)
    let remainingSeconds = formatSeconds(remainingTimestamp)
    m.reply(`Kamu masih keletihan setelah berburu. Tunggu *00:${remainingMinutes}:${remainingSeconds}* untuk hunting lagi.`)
  }
}

handler.help = ["hunt"]
handler.tags = ["rpg"]
handler.command = /^(hunt(ing)?)$/i
handler.register = true
handler.group = true
handler.rpg = true
handler.energy = 5
export default handler

function formatMinutes(ms) {
  let m = isNaN(ms) ? "02" : Math.floor(ms / 60000) % 60
  return [m].map((v) => v.toString().padStart(2, 0)).join(":")
}

function formatSeconds(ms) {
  let s = isNaN(ms) ? "60" : Math.floor(ms / 1000) % 60
  return [s].map((v) => v.toString().padStart(2, 0)).join(":")
}
