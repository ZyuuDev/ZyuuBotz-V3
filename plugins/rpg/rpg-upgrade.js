import { toRupiah, isNumber, capitalize } from "../../lib/func.js"

let price = {
  fishingrod: { wood: 100, string: 100, bank: 100000 },
  pickaxe: { wood: 100, iron: 100, bank: 100000 },
  sword: { wood: 100, iron: 150, bank: 100000 },
  armor: { iron: 100, gold: 50, bank: 100000 },
  atm: { emerald: 10, bank: 100000 },
}

let handler = async (m, { senderKey, conn, args, usedPrefix, command }) => {
  let stock = global.db.data.bots.stock
  let user = global.db.data.users[senderKey]
  let type = (args[0] || "").toLowerCase()
  let total = Math.floor(isNumber(args[1]) ? Math.min(Math.max(parseInt(args[1]), 1), Number.MAX_SAFE_INTEGER) : 1)
  let emot = (v) => global.rpg.emoticon(v)
  if (!price[type])
    return m.reply(
      `
*ITEM KAMU:* ${
        user.fishingrod > 0
          ? `
${emot("fishingrod")} Fishingrod ( ${user.fishingrod >= 10 ? "Max" : `Lv.${user.fishingrod}`} )`
          : ""
      } ${
        user.pickaxe > 0
          ? `
${emot("pickaxe")} Pickaxe ( ${user.pickaxe >= 10 ? "Max" : `Lv.${user.pickaxe}`} )`
          : ""
      } ${
        user.sword > 0
          ? `
${emot("sword")} Sword ( ${user.sword >= 10 ? "Max" : `Lv.${user.sword}`} )`
          : ""
      } ${
        user.armor > 0
          ? `
${emot("armor")} Armor ( ${user.armor >= 10 ? "Max" : `Lv.${user.armor}`} )`
          : ""
      } ${
        user.atm > 0
          ? `
${emot("atm")} Atm ( Lv.${toRupiah(user.atm)} )`
          : ""
      } ${
        user.fishingrod > 0 && user.fishingrod < 10
          ? `

▧ Harga Next Upgrade Fishingrod ${emot("fishingrod")}
〉 ${toRupiah(price.fishingrod.wood * user.fishingrod)} Wood ${emot("wood")}
〉 ${toRupiah(price.fishingrod.string * user.fishingrod)} String ${emot("string")}
〉 ${toRupiah(price.fishingrod.bank * user.fishingrod)} Bank ${emot("bank")}`
          : ""
      } ${
        user.pickaxe > 0 && user.pickaxe < 10
          ? `

▧ Harga Next Upgrade Pickaxe ${emot("pickaxe")}
〉 ${toRupiah(price.pickaxe.wood * user.pickaxe)} Wood ${emot("wood")}
〉 ${toRupiah(price.pickaxe.iron * user.pickaxe)} Iron ${emot("iron")}
〉 ${toRupiah(price.pickaxe.bank * user.pickaxe)} Bank ${emot("bank")}`
          : ""
      } ${
        user.sword > 0 && user.sword < 10
          ? `

▧ Harga Next Upgrade Sword ${emot("sword")}
〉 ${toRupiah(price.sword.wood * user.sword)} Wood ${emot("wood")}
〉 ${toRupiah(price.sword.iron * user.sword)} Iron ${emot("iron")}
〉 ${toRupiah(price.sword.bank * user.sword)} Bank ${emot("bank")}`
          : ""
      } ${
        user.armor > 0 && user.armor < 10
          ? `

▧ Harga Next Upgrade Armor ${emot("armor")}
〉 ${toRupiah(price.armor.iron * user.armor)} Iron ${emot("iron")}
〉 ${toRupiah(price.armor.gold * user.armor)} Gold ${emot("gold")}
〉 ${toRupiah(price.armor.bank * user.armor)} Bank ${emot("bank")}`
          : ""
      } ${
        user.atm > 0
          ? `

▧ Harga Next Upgrade Atm ${emot("atm")}
〉 ${toRupiah(price.atm.emerald * user.atm)} Emerald ${emot("emerald")}
〉 ${toRupiah(price.atm.bank * user.atm)} Bank ${emot("bank")}`
          : ""
      }

Contoh:
${usedPrefix + command} pickaxe 1
`.trim(),
    )
  if (user[type] === 0) return m.reply(`Kamu belum memiliki ${type}`)
  if (user[type] > 10 && type !== "atm") return m.reply(`Level ${type} kamu telah Max!`)
  if (total + user[type] > 10 && type != "atm") return m.reply(`Maximal level ${capitalize(type)} ${emot(type)} adalah 10`)
  let required = Object.keys(price[type]).reduce((acc, key) => {
    acc[key] = price[type][key] * total * user[type]
    return acc
  }, {})
  let materials = Object.keys(required)
  let lackMaterials = materials.filter((material) => required[material] > user[material])
  if (lackMaterials.length)
    return m.reply(
      `
Material kamu kurang!!
${lackMaterials.map((material) => `${emot(material)} ${material.charAt(0).toUpperCase() + material.slice(1)} kamu kurang *${toRupiah(required[material] - user[material])}*`).join("\n")}
`.trim(),
    )
  user[type] += total
  materials.forEach((material) => {
    user[material] -= required[material]
    stock[material] += required[material]
  })

  let rng = Math.random()
  let isCrit = false
  let isFail = false

  if (rng > 0.9) {
    // CRIT! Double stats!
    isCrit = true
    if (type !== "atm") user[`${type}durability`] = user[type] * 100 // Double durability parameter
    if (type === "atm") user.fullatm = user.atm * 2000000000 // Double storage
  } else if (rng < 0.1) {
    // FAIL! Item downgraded slightly or just no upgrades but material taken. Here we cancel the level upgrade.
    isFail = true
    user[type] -= total
    // Keep durability same as whatever level they had
    if (type !== "atm") user[`${type}durability`] = user[type] * 50
    if (type === "atm") user.fullatm = user.atm * 1000000000
  } else {
    // Normal
    if (type !== "atm") user[`${type}durability`] = user[type] * 50
    if (type === "atm") user.fullatm = user.atm * 1000000000
  }

  if (isFail) {
    m.reply(
      `⚠️ *UPGRADE GAGAL!* Pandai Besi melakukan kesalahan. Material hangus tapi item kamu tertunda naiknya.\n${materials
        .map((v) => {
          return `*- ${toRupiah(required[v])} ${capitalize(v)} ${emot(v)}*`
        })
        .join("\n")}`.trim(),
    )
  } else if (isCrit) {
    m.reply(
      `✨ *CRITICAL SUCCESS!* Pandai Besi menemukan inspirasi! *${capitalize(type)}* ${emot(type)} kamu naik menakjubkan ke level *${toRupiah(user[type])}* dengan kapabilitas *(DOUBLE POWER)* bertambah jadi *${toRupiah(type === "atm" ? user.fullatm : user[`${type}durability`])}* storage/durability!\n${materials
        .map((v) => {
          return `*- ${toRupiah(required[v])} ${capitalize(v)} ${emot(v)}*`
        })
        .join("\n")}`.trim(),
    )
  } else {
    m.reply(
      `Sukses mengupgrade *${capitalize(type)}* ${emot(type)} ke level *${toRupiah(user[type])}* dan menambah ${type === "atm" ? "storage" : "durability"} sebanyak *${toRupiah(type === "atm" ? user.fullatm : user[`${type}durability`])}*\n${materials
        .map((v) => {
          return `*- ${toRupiah(required[v])} ${capitalize(v)} ${emot(v)}*`
        })
        .join("\n")}`.trim(),
    )
  }
}
handler.help = ["upgrade"]
handler.tags = ["rpg"]
handler.command = /^(up(grade)?)$/i
handler.register = true
handler.group = true
handler.rpg = true
export default handler
