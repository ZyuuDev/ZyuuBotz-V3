import { msToDuration, scaleReward, toRupiah } from "../../lib/func.js"
import fs from "fs"

let handler = async (m, { senderKey, conn, usedPrefix, command, args }) => {
  conn.dungeon = conn.dungeon ? conn.dungeon : {}
  let user = global.db.data.users[senderKey]

  // Persyaratan HP dan alat
  if (user.sword < 1 || user.armor < 1 || user.health < 80) {
    let miss = []
    if (user.sword < 1) miss.push("🗡️ Sword (Ketik: .craft sword)")
    if (user.armor < 1) miss.push("🥼 Armor (Ketik: .craft armor)")
    if (user.health < 80) miss.push("❤️ Health kudu > 80 (Ketik: .heal)")
    return m.reply(`Woila, mau mati konyol lu masuk dungeon tanpa persiapan?\nKurang syarat nih:\n${miss.join("\n")}`)
  }

  // Cek apakah user lg main
  if (Object.values(conn.dungeon).find((room) => room.id.startsWith("dungeon") && [room.game.player1, room.game.player2, room.game.player3, room.game.player4].includes(senderKey))) {
    return m.reply("Lu masih di dalam party dungeon lain. Selesain dulu lah ntu.")
  }

  let timePassed = new Date() - (user.lastdungeon || 0)
  if (timePassed < 600000) return m.reply(`Nafas cuy, lu barusan abis dibantai goblin.\nTunggu cooldown kelar: ⏲️ ${msToDuration(600000 - timePassed)}!`)

  let subCommand = args[0] ? args[0].toLowerCase() : ""
  let isSolo = subCommand === "sendiri" || subCommand === "solo"

  let dungimg = ["dungeon1.jpg", "dungeon2.jpg", "dungeon3.jpg"]

  if (isSolo) {
    // INSTANT SOLO DUNGEON
    user.health -= Math.floor(Math.random() * 60) + 20 // solo = kena bacok lebih keras
    if (user.health < 0) user.health = 0
    user.sworddurability -= Math.floor(Math.random() * 20) + 10

    if (user.sworddurability < 1) {
      user.sword -= 1
      user.sworddurability = 40
      m.reply("🗡️ ⚠️ *SWORD LU PATAH BANG!* Awas, rajin-rajin repair!")
    }

    // Rewards untuk Solo (scale 1x)
    let money = scaleReward(Math.floor(Math.random() * 10000), user.level)
    let exp = scaleReward(Math.floor(Math.random() * 5000), user.level)
    let rock = Math.floor(Math.random() * 25)
    let iron = Math.floor(Math.random() * 10)
    let common = Math.random() < 0.5 ? 2 : 0
    let uncommon = Math.random() < 0.2 ? 1 : 0
    let mythic = Math.random() < 0.05 ? 1 : 0 // 5% hoki mythic

    user.money += money
    user.exp += exp
    user.rock += rock
    user.iron += iron
    user.common += common
    user.uncommon += uncommon
    user.mythic += mythic
    user.lastdungeon = new Date() * 1

    let report = `🔥 *SOLO DUNGEON CRAWL* 🔥\nLu nekat masuk ke dalem goa penuh moster buas sendirian! Lu dibaku hantam abis-abisan tapi lu berhasil bawa balik harta!\n\n*Health Sisa*: ${user.health}\n\n*—[ R E W A R D S ]—*\n💰 Money: +${toRupiah(money)}\n✨ Exp: +${toRupiah(exp)}\n🪨 Batu: +${rock}\n⛓️ Iron: +${iron}\n${mythic > 0 ? "🌟 MYTHIC CRATE: +1" : ""}`

    return conn.adReply(m.chat, report, "- S O L O  D U N G E O N -", "", fs.readFileSync("./media/" + dungimg[Math.floor(Math.random() * dungimg.length)]), global.config.website, m)
  }

  // --- MULTIPLAYER ROOM MATCHMAKING ---
  let room = Object.values(conn.dungeon).find((room) => room.state === "WAITING" && (subCommand ? room.name === subCommand : true))

  if (room) {
    if (!room.game.player2) {
      room.player2 = m.chat
      room.game.player2 = senderKey
    } else if (!room.game.player3) {
      room.player3 = m.chat
      room.game.player3 = senderKey
    } else if (!room.game.player4) {
      room.player4 = m.chat
      room.game.player4 = senderKey
      room.state = "PLAYING"
    }

    let pWait = !room.game.player4 ? `Kurang ${!room.game.player3 && !room.game.player4 ? "2" : "1"} Player party lagi. Atau kalau lu ga sabar panggil ketik: *.dungeon sendiri* buat solo run!` : "PARTY PENUH! GAS BERANGKAT!!"

    m.reply(`*⚔️ LOBBY DUNGEON ⚔️*\n${pWait}`)

    if (room.state === "PLAYING") {
      // KASIH JEDA 3 DETIK BIAR KAYA MASUK PORTAL REALISTIS
      setTimeout(async () => {
        let partyMembers = [room.game.player1, room.game.player2, room.game.player3, room.game.player4]

        let damageHp = Math.floor(Math.random() * 40) + 10 // Party = dikeroyok = hp kurang dikit
        let damageSword = Math.floor(Math.random() * 15)

        let money = scaleReward(Math.floor(Math.random() * 50000), user.level)
        let exp = scaleReward(Math.floor(Math.random() * 20000), user.level)
        let iron = Math.floor(Math.random() * 30)
        let diamond = Math.random() < 0.2 ? 1 : 0

        let results = `🔥 *PARTY CLEARED THE DUNGEON!* 🔥\nBOS MONSTER MATI! Harta karun dibagi rata buat party members!\n\n*Damage Rate*: -${damageHp} HP, -${damageSword} Sword Dura\n\n*—[ R E W A R D S (Per Player) ]—*\n💰 Money: +${toRupiah(money)}\n✨ Exp: +${toRupiah(exp)}\n⛓️ Iron: +${iron}\n${diamond > 0 ? "💎 DIAMOND: +1 (HARTA RARE!!)" : ""}`

        for (let p of partyMembers) {
          let u = global.db.data.users[p]
          if (!u) continue

          u.health -= damageHp
          if (u.health < 0) u.health = 0

          u.sworddurability -= damageSword
          if (u.sworddurability < 1) {
            u.sword -= 1
            u.sworddurability = 40
          }

          u.money += money
          u.exp += exp
          u.iron += iron
          u.diamond += diamond
          u.lastdungeon = new Date() * 1
        }

        let mem1 = room.player1
        await conn.adReply(mem1, results, "- P A R T Y  D U N G E O N -", "", fs.readFileSync("./media/" + dungimg[Math.floor(Math.random() * dungimg.length)]), global.config.website, m)
        // Simplified, we just reply to the chat because this is typically sent in a whatsapp group.
        delete conn.dungeon[room.id]
      }, 3000)
    }
  } else {
    room = {
      id: "dungeon-" + +new Date(),
      player1: m.chat,
      player2: "",
      player3: "",
      player4: "",
      state: "WAITING",
      game: {
        player1: senderKey,
        player2: "",
        player3: "",
        player4: "",
      },
      name: subCommand,
    }
    m.reply(`*⚔️ LOBBY DUNGEON DIBUAT ⚔️*\nNunggu 3 player lagi buat jalan!\n\nSaran: Kalau pingin langsung sikat tanpa babibu, ketik *${usedPrefix}dungeon solo* atau *${usedPrefix}dungeon sendiri* aja boss!`)
    conn.dungeon[room.id] = room
  }
}
handler.help = ["dungeon"]
handler.tags = ["rpg"]
handler.command = /^(dungeon)$/i
handler.level = 15
handler.rpg = true
handler.group = true
export default handler
