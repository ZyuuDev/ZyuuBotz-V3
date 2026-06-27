import { checkUser } from "../../lib/checkUser.js"
import { toRupiah, isNumber, capitalize } from "../../lib/func.js"

let items = ["money", "bank", "potion", "trash", "wood", "rock", "string", "petfood", "emerald", "diamond", "gold", "iron", "common", "uncommon", "mythic", "legendary", "pet", "chip", "anggur", "apel", "jeruk", "mangga", "pisang", "bibitanggur", "bibitapel", "bibitjeruk", "bibitmangga", "bibitpisang"]

// 2% tax configuration
const adminTax = 0.02

let handler = async (m, { senderKey, conn, args, usedPrefix, command }) => {
  let user = global.db.data.users[senderKey]
  let avalItems = items.filter((v) => v in user && typeof user[v] == "number")
  let type = (args[0] || "").toLowerCase()

  let validStr = avalItems.map((v) => `${global.rpg.emoticon(v)}${v}`.trim()).join("\n")
  let lol = `*––––––『 PUSAT TRANSFER 』––––––*\n\nKirim item / uang ke temen. Khusus Money, kena pajak transfer 2% dari negara.\n\nContoh: ${usedPrefix}${command} money 10000 @${senderKey.split("@")[0]}\n\n📍 Item yg bisa lu TF:\n${validStr}`.trim()

  if (!avalItems.includes(type)) return conn.reply(m.chat, lol, m, { mentions: [senderKey] })

  let count = Math.min(Number.MAX_SAFE_INTEGER, Math.max(1, isNumber(args[1]) ? parseInt(args[1]) : 1))
  let who = m.mentionedJid && m.mentionedJid[0] ? m.mentionedJid[0] : args[2] ? args[2].replace(/[@ .+-]/g, "") + "@s.whatsapp.net" : ""

  const quotedKey = await checkUser(conn, who)
  let _user = global.db.data.users[quotedKey]

  if (!quotedKey) return m.reply("Lu mau trf hantu? Tag atau masukin nomernya bang!")
  if (!(quotedKey in global.db.data.users)) return m.reply(`Databasenya ga kenal sama target lu.`)
  if (quotedKey === senderKey) return m.reply("Lu gila ya trf duit ke diri lu sendiri?")
  if (user[type] < count) return m.reply(`Saldo/stok lu ga cukup buat tf. Kurang sekitar *${toRupiah(count - user[type])}* lagi.`)
  if (type === "money" && _user[type] > 99999998) return m.reply(`Sultan alert! Dompet @${quotedKey.split("@")[0]} udh limit mentok.`, false, { mentions: [quotedKey] })
  if (type === "bank" && count > _user.fullatm) return m.reply(`Kapasitas bank @${quotedKey.split("@")[0]} udah ga muat nampung!`, false, { mentions: [quotedKey] })

  let deductions = count
  let taxAmount = 0

  if (type === "money" || type === "bank") {
    taxAmount = Math.ceil(count * adminTax)
    deductions = count + taxAmount
  }

  if (user[type] < deductions) return m.reply(`Transaksi gagal! Sisa saldo l ga kuat nanggung pajak transfer 2% (Pajak: ${toRupiah(taxAmount)}).`)

  user[type] -= deductions
  _user[type] += count

  let taxStr = taxAmount > 0 ? `\n*⚖️ Pajak 2%: ${toRupiah(taxAmount)}*` : ""
  m.reply(`*––––––『 𝚃𝚁𝙰𝙽𝚂𝙵𝙴𝚁  𝚂𝚄𝙺𝚂𝙴𝚂 』––––––*\n\n*📦 Tipe:* ${capitalize(type)} ${global.rpg.emoticon(type)}\n*🧮 Jumlah Dikirim:* ${toRupiah(count)}${taxStr}\n*📨 Kepada:* @${(quotedKey || "").replace(/@s\.whatsapp\.net/g, "")}`, null, { mentions: [quotedKey] })
}

handler.help = ["transfer"]
handler.tags = ["rpg"]
handler.command = /^(transfer|tf)$/i
handler.register = true
handler.group = true
handler.rpg = true
export default handler
