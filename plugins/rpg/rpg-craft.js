let handler = async (m, { senderKey, conn, command, args, usedPrefix }) => {
  let type = (args[0] || "").toLowerCase()
  let user = global.db.data.users[senderKey]
  let { stock } = global.db.data.bots

  let caption = `
*⚒️ BENGKEL CRAFTING*
▧ Pickaxe ⛏️  (10 Kayu, 5 Batu, 5 Iron, 20 String)
▧ Sword 🗡️    (10 Kayu, 15 Iron)
▧ Fishingrod 🎣(10 Kayu, 2 Iron, 20 String)
▧ Armor 🥼    (30 Iron, 1 Emerald, 5 Diamond)
▧ Atm 💳      (3 Emerald, 6 Diamond, 10k Money)

📌 *Peluang Bengkel:*
- 75% Sukses normal.
- 15% 💥 *GAGAL!* (Tangan melepuh, material hangus setengah, barang tak jadi).
- 10% ✨ *GREAT SUCCESS!* (Tukang sihir baik hati, 50% material dikembalikan gratis!).

Contoh: ${usedPrefix + command} pickaxe`
  try {
    if (/craft|Crafting/i.test(command)) {
      const req = {
        pickaxe: { wood: 10, rock: 5, iron: 5, string: 20 },
        sword: { wood: 10, iron: 15 },
        fishingrod: { wood: 10, iron: 2, string: 20 },
        armor: { iron: 30, emerald: 1, diamond: 5 },
        atm: { emerald: 3, diamond: 6, money: 10000 },
      }

      if (!req[type]) return m.reply(caption)
      if (user[type] > 0) return m.reply("❌ Lo udah punya barang ini bang! Ngapain bikin dua, mubazir!")

      let r = req[type]
      let miss = []
      for (let [item, amt] of Object.entries(r)) {
        if ((user[item] || 0) < amt) miss.push(`-${amt - (user[item] || 0)} ${item}`)
      }
      if (miss.length > 0) return m.reply(`Bahan lu kurang woy!\nMinimal kumpulin dulu:\n${miss.join("\n")}`)

      let rng = Math.random()

      if (rng < 0.15) {
        // FAIL: Consume HALF materials, no item
        for (let [item, amt] of Object.entries(r)) {
          let cost = Math.max(1, Math.floor(amt / 2))
          user[item] -= cost
          stock[item] = (stock[item] || 0) + cost
        }
        return m.reply(`💥 *CRAFTING GAGAL TOTAL!*
Las lu meledak! Tangan lu keseleo, barang ga jadi, dan sebagian material u hangus terbakar! Gws.`)
      }

      let isGreatSuccess = rng > 0.9

      // SUCCESS OR GREAT SUCCESS
      for (let [item, amt] of Object.entries(r)) {
        let cost = isGreatSuccess ? Math.floor(amt / 2) : amt
        user[item] -= cost
        stock[item] = (stock[item] || 0) + cost
      }

      user[type] += 1
      if (type !== "atm") user[`${type}durability`] = 40
      else user.fullatm = 1000000000

      if (isGreatSuccess) {
        return m.reply(`✨ *GREAT SUCCESS!* ✨
Lu dirasuki roh Blacksmith legendaris! Mengerjakan ${type.toUpperCase()} dengan sangat rapi sampai menghemat 50% material lu! Barang langsung masuk inventory.`)
      } else {
        return m.reply(`✅ Sukses merakit 1 buah *${type.toUpperCase()}*. Barang sudah masuk ke inventory!`)
      }
    }
  } catch (err) {
    m.reply("Error\n\n\n" + String(err))
  }
}

handler.help = ["craft"]
handler.tags = ["rpg"]
handler.command = /^(craft|crafting|chant)/i
handler.register = true
handler.group = true
handler.rpg = true
export default handler
