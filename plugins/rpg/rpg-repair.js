let handler = async (m, { senderKey, conn, usedPrefix, command, args }) => {
  let type = (args[0] || "").toLowerCase()
  let _type = (args[0] || "").toLowerCase()
  let user = global.db.data.users[senderKey]

  let caption = `
    █▀▀▀▀█▀▀▀▀█▀▀▀▀█
    █────█────█────█
    █▄▄▄▄█▄▄▄▄█▄▄▄▄█
    █▀▀▀▀█▀▀▀▀█▀▀▀▀█
    █────█────█────█
    █▄▄▄▄█▄▄▄▄█▄▄▄▄█
    █▀▀▀▀█▀▀▀▀█▀▀▀▀█
    █────█────█────█
    █▄▄▄▄█▄▄▄▄█▄▄▄▄█

▧ Pickaxe ⛏️
▧ Sword ⚔️
▧ Fishingrod 🎣
▧ Armor 🥼

*❏ RECIPE*

▧ Pickaxe ⛏️
〉  20 Rock
〉 20 Wood
〉 20 Iron
〉 1 Diamond

▧ Sword ⚔️
〉 20 Wood
〉 20 Iron
〉 2 Gold
〉 1 Diamond

▧ FishingRod ⚔️
〉 20 Wood
〉 20 String
〉 20 Iron
〉 1 Diamond

▧ Armor 🥼
〉 15 Iron
〉 2 Gold
〉 1 Diamond
`
  if (/repair/i.test(command)) {
    const count = args[1] && args[1].length > 0 ? Math.min(99999999, Math.max(parseInt(args[1]), 1)) : !args[1] || args.length < 3 ? 1 : Math.min(1, count)
    switch (type) {
      case "pickaxe":
        if (user.pickaxedurability > 99) return m.reply("Tools ini belum memiliki kerusakan")
        if (user.pickaxe == 0) return m.reply("Kamu belum memilik ini")
        if (user.diamond < 1 || user.rock < 20 || user.wood < 20 || user.iron < 20) return m.reply(`Barang tidak cukup!`)
        user.rock -= 20
        user.wood -= 20
        user.iron -= 20
        user.diamond -= 1

        if (Math.random() > 0.85) {
          user.pickaxedurability += 100
          m.reply("✨ *GREAT SUCCESS!* Reparasi Pickaxe lu sangat sempurna sampai ketahanannya bertambah dobel!")
        } else if (Math.random() < 0.15) {
          user.pickaxedurability += 30
          m.reply("⚠️ *GAGAL REPARASI!* Material kotor, mekanik salah ketok. Durability cuma nambah 30 doang.")
        } else {
          user.pickaxedurability = 100
          m.reply("🔨 Sukses memperbaiki Pickaxe!")
        }
        break
      case "sword":
        if (user.sworddurability > 99) return m.reply("Tools ini belum memiliki kerusakan")
        if (user.sword == 0) return m.reply("Kamu belum memilik ini")
        if (user.diamond < 1 || user.wood < 20 || user.iron < 20 || user.gold < 2) return m.reply(`Barang tidak cukup!`)
        user.wood -= 20
        user.iron -= 20
        user.gold -= 3
        user.diamond -= 1

        if (Math.random() > 0.85) {
          user.sworddurability += 100
          m.reply("✨ *GREAT SUCCESS!* Pedangmu diasah dengan sangat mulus oleh pandai besi (Double Durability).")
        } else if (Math.random() < 0.15) {
          user.sworddurability += 30
          m.reply("⚠️ *GAGAL REPARASI!* Material kualitas rendah. Pedang masih sedikit cacat pas selesai ditempa.")
        } else {
          user.sworddurability = 100
          m.reply("🔨 Sukses memperbaiki Pedang!")
        }
        break
      case "fishingrod":
        if (user.fishingroddurability > 99) return m.reply("Tools ini belum memiliki kerusakan")
        if (user.fishingrod == 0) return m.reply("Kamu belum memiliki ini")
        if (user.diamond < 1 || user.string < 20 || user.wood < 20 || user.iron < 20) return m.reply(`Barang tidak cukup!`)
        user.wood -= 20
        user.string -= 20
        user.iron -= 20
        user.diamond -= 1

        if (Math.random() > 0.85) {
          user.fishingroddurability += 100
          m.reply("✨ *GREAT SUCCESS!* Tali pancingan diikat material ajaib. Awetnya nembus overlimit (Double Durability).")
        } else if (Math.random() < 0.15) {
          user.fishingroddurability += 30
          m.reply("⚠️ *GAGAL REPARASI!* Tali pancingan murahan. Benang kusut pas dipasang.")
        } else {
          user.fishingroddurability = 100
          m.reply("🔨 Sukses memperbaiki Pancingan!")
        }
        break
      case "armor":
        if (user.armordurability > 99) return m.reply("Tools ini belum memiliki kerusakan")
        if (user.armor == 0) return m.reply("Kamu belum memilik ini")
        if (user.diamond < 1 || user.iron < 15 || user.gold < 2) return m.reply(`Barang tidak cukup!`)
        user.iron -= 15
        user.gold -= 2
        user.diamond -= 1

        if (Math.random() > 0.85) {
          user.armordurability += 100
          m.reply("✨ *GREAT SUCCESS!* Armor lo ditempa pake sihir langka, sekarang tebelnya ga ngotak (Double Durability).")
        } else if (Math.random() < 0.15) {
          user.armordurability += 30
          m.reply("⚠️ *GAGAL REPARASI!* Baju pelindung retak dikit pas dicetak ulang.")
        } else {
          user.armordurability = 100
          m.reply("🔨 Sukses memperbaiki Armor!")
        }
        break
      default:
        return m.reply(caption)
    }
  }
}

handler.help = ["repair"]
handler.tags = ["rpg"]
handler.command = /^(repair)/i
handler.register = true
handler.group = true
handler.rpg = true
export default handler
