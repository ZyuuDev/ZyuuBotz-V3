import { checkUser } from "../../lib/checkUser.js"
import { toRupiah } from "../../lib/func.js"

const ALLOWED_ITEMS = [
  "money", "bank", "chip", "exp", "health", "limit",
  "diamond", "gold", "emerald", "iron",
  "wood", "rock", "string", "trash",
  "potion", "umpan", "upgrader", "petfood",
  "anggur", "mangga", "pisang", "apel", "jeruk",
  "bibitanggur", "bibitmangga", "bibitpisang", "bibitapel", "bibitjeruk",
  "common", "uncommon", "mythic", "legendary", "pet",
  "steak", "ayam_goreng", "ribs", "roti", "udang_goreng", "bacon",
  "gandum", "minyak", "garam", "limit", "limitjb"
]

const ACTIONS = {
  add: { label: "Ditambahkan", emoji: "📥" },
  delete: { label: "Dikurangi", emoji: "📤" },
}

let handler = async (m, { conn, senderKey, args, usedPrefix, command }) => {
  const prefix = usedPrefix + command
  const action = (args[0] || "").toLowerCase()
  const itemName = (args[1] || "").toLowerCase()
  const rawAmount = args[2]

  if (!ACTIONS[action]) {
    const itemList = ALLOWED_ITEMS.map((v) => `• ${v}`).join("\n")
    return m.reply(
      `*📦 DATABASE MANAGER*\n\n` +
      `Gunakan format:\n` +
      `*${prefix} add <item> <jumlah> @tag*\n` +
      `*${prefix} delete <item> <jumlah> @tag*\n\n` +
      `Contoh:\n` +
      `_${prefix} add diamond 100 @628xxx_\n` +
      `_${prefix} delete money 5000 @628xxx_\n\n` +
      `*📋 Daftar Item:*\n${itemList}`
    )
  }

  if (!itemName) {
    return m.reply(`Masukkan nama item!\n\nContoh: ${prefix} ${action} diamond 100 @628xxx`)
  }

  if (!ALLOWED_ITEMS.includes(itemName)) {
    return m.reply(
      `Item *${itemName}* tidak ditemukan!\n\n` +
      `*📋 Daftar Item:*\n${ALLOWED_ITEMS.map((v) => `• ${v}`).join("\n")}`
    )
  }

  if (!rawAmount) {
    return m.reply(`Masukkan jumlah!\n\nContoh: ${prefix} ${action} ${itemName} 100 @628xxx`)
  }

  const amount = parseInt(rawAmount.replace(/[^0-9]/g, ""), 10)
  if (!amount || isNaN(amount) || amount <= 0) {
    return m.reply("Jumlah harus berupa angka positif!")
  }

  const who = m.mentionedJid && m.mentionedJid[0]
    ? m.mentionedJid[0]
    : m.quoted
      ? m.quoted.sender
      : args[3]
        ? args[3].replace(/[^0-9]/g, "") + "@s.whatsapp.net"
        : false

  if (!who) {
    return m.reply(`Tag atau masukkan nomor target!\n\nContoh: ${prefix} ${action} ${itemName} ${amount} @628xxx`)
  }

  const quotedKey = await checkUser(conn, who)
  const user = global.db.data.users[quotedKey]

  if (!user) {
    return m.reply(`User @${quotedKey.split("@")[0]} tidak ada di database!`, null, { mentions: [quotedKey] })
  }

  if (typeof user[itemName] !== "number") {
    return m.reply(`Property *${itemName}* tidak ditemukan di data user @${quotedKey.split("@")[0]}!`, null, { mentions: [quotedKey] })
  }

  const { label, emoji } = ACTIONS[action]
  const before = user[itemName]

  if (action === "add") {
    user[itemName] += amount
  } else {
    if (user[itemName] < amount) {
      return m.reply(
        `Gagal! *${itemName}* milik @${quotedKey.split("@")[0]} hanya *${toRupiah(user[itemName])}*, tidak cukup untuk dikurangi *${toRupiah(amount)}*`,
        null,
        { mentions: [quotedKey] }
      )
    }
    user[itemName] -= amount
  }

  const after = user[itemName]
  const targetName = await conn.getName(quotedKey)

  m.reply(
    `${emoji} *DATABASE UPDATE*\n\n` +
    `*👤 Target:* @${quotedKey.split("@")[0]} (${targetName})\n` +
    `*🗂️ Item:* ${itemName}\n` +
    `*📊 Aksi:* ${label}\n` +
    `*🔢 Jumlah:* ${toRupiah(amount)}\n` +
    `*📉 Sebelum:* ${toRupiah(before)}\n` +
    `*📈 Sesudah:* ${toRupiah(after)}`,
    null,
    { mentions: [quotedKey] }
  )
}

handler.help = ["database"]
handler.tags = ["mods"]
handler.command = /^(database)$/i
handler.mods = true

export default handler
