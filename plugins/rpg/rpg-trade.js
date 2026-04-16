import { checkUser } from "../../lib/checkUser.js"
import { toRupiah, isNumber, capitalize } from "../../lib/func.js"

let tradeableItems = ["money", "bank", "potion", "trash", "wood", "rock", "string", "petfood", "emerald", "diamond", "gold", "iron", "common", "uncommon", "mythic", "legendary", "pet", "chip", "anggur", "apel", "jeruk", "mangga", "pisang", "bibitanggur", "bibitapel", "bibitjeruk", "bibitmangga", "bibitpisang"]

let handler = async (m, { senderKey, conn, args, usedPrefix, command }) => {
  conn.trade = conn.trade ? conn.trade : {}
  let emot = (v) => global.rpg.emoticon(v)
  let user = global.db.data.users[senderKey]
  let items = tradeableItems.filter((v) => v in user && typeof user[v] == "number")

  let type = (args[0] || "").toLowerCase()
  let count = Math.min(Number.MAX_SAFE_INTEGER, Math.max(1, isNumber(args[1]) ? parseInt(args[1]) : 0))

  if (!type || !items.includes(type) || !count) {
    let cap = `*––––––『 𝚃𝚁𝙰𝙳𝙴 』––––––*

Tukar item dengan pemain lain!

*Cara penggunaan:*
> ${usedPrefix + command} <item> <jumlah> @tag

*Contoh:*
> ${usedPrefix + command} diamond 100 @628xxx

*Tradeable Items:*
${items.map((v) => `${emot(v)} ${capitalize(v)}`).join("\n")}`.trim()
    return m.reply(cap)
  }

  let who = m.mentionedJid && m.mentionedJid[0] ? m.mentionedJid[0] : args[2] ? args[2].replace(/[@ .+-]/g, "") + "@s.whatsapp.net" : ""
  const quotedKey = await checkUser(conn, who)

  if (!quotedKey) return m.reply("Tag salah satu, atau ketik nomornya!")
  if (!(quotedKey in global.db.data.users)) return m.reply(`User tidak ditemukan di database!`)
  if (quotedKey === senderKey) return m.reply("Tidak bisa trade dengan diri sendiri!")
  if (user[type] < count) return m.reply(`${capitalize(type)} ${emot(type)} kamu tidak cukup! Kamu hanya punya ${toRupiah(user[type])}`)

  // Check if sender already has an active trade
  let existingRoom = Object.values(conn.trade).find(
    (room) => (room.p1 === senderKey || room.p2 === senderKey) && room.chat === m.chat
  )

  // Check if there's a room waiting for this sender's offer
  let pendingRoom = Object.values(conn.trade).find(
    (room) => room.p2 === senderKey && room.p1 === quotedKey && room.status === "waiting_offer" && room.chat === m.chat
  )

  if (pendingRoom) {
    // User B is responding with their offer
    pendingRoom.p2Item = type
    pendingRoom.p2Count = count
    pendingRoom.status = "waiting_confirm"
    pendingRoom.p1Confirm = false
    pendingRoom.p2Confirm = false

    clearTimeout(pendingRoom.waktu)
    pendingRoom.waktu = setTimeout(() => {
      if (conn.trade[pendingRoom.id]) {
        conn.reply(m.chat, `*Trade dibatalkan!* Waktu konfirmasi habis.`, null)
        delete conn.trade[pendingRoom.id]
      }
    }, 60000)

    let p1Name = "@" + pendingRoom.p1.split("@")[0]
    let p2Name = "@" + pendingRoom.p2.split("@")[0]

    let caption = `*––––––『 𝚃𝚁𝙰𝙳𝙴 𝙲𝙾𝙽𝙵𝙸𝚁𝙼 』––––––*

${p1Name} menawarkan *${toRupiah(pendingRoom.p1Count)} ${capitalize(pendingRoom.p1Item)}* ${emot(pendingRoom.p1Item)}
${p2Name} menawarkan *${toRupiah(count)} ${capitalize(type)}* ${emot(type)}

Apakah kedua pihak setuju?
Balas *Y* untuk setuju atau *N* untuk membatalkan.

_Trade akan otomatis dibatalkan dalam 60 detik._`

    await conn.reply(m.chat, caption, m, {
      contextInfo: { mentionedJid: [pendingRoom.p1, pendingRoom.p2] },
    })
    return
  }

  if (existingRoom) return m.reply("Kamu masih memiliki trade yang berjalan! Selesaikan atau tunggu hingga expired.")

  // Check if target already has an active trade in this chat
  let targetRoom = Object.values(conn.trade).find(
    (room) => (room.p1 === quotedKey || room.p2 === quotedKey) && room.chat === m.chat
  )
  if (targetRoom) return m.reply("User tersebut masih memiliki trade yang berjalan!")

  // Create new trade room
  let id = "trade_" + Date.now()

  conn.trade[id] = {
    id,
    chat: m.chat,
    p1: senderKey,
    p2: quotedKey,
    p1Item: type,
    p1Count: count,
    p2Item: null,
    p2Count: 0,
    p1Confirm: false,
    p2Confirm: false,
    status: "waiting_offer",
    waktu: setTimeout(() => {
      if (conn.trade[id]) {
        conn.reply(m.chat, `*Trade dibatalkan!* Waktu habis, @${quotedKey.split("@")[0]} tidak memberikan offer.`, null, {
          contextInfo: { mentionedJid: [quotedKey] },
        })
        delete conn.trade[id]
      }
    }, 60000),
  }

  let senderName = "@" + senderKey.split("@")[0]
  let targetName = "@" + quotedKey.split("@")[0]

  let caption = `*––––––『 𝚃𝚁𝙰𝙳𝙴 𝚁𝙴𝚀𝚄𝙴𝚂𝚃 』––––––*

${senderName} ingin trade dengan ${targetName}!

*Offer:* ${toRupiah(count)} ${capitalize(type)} ${emot(type)}

${targetName}, silakan balas dengan offer kamu:
> ${usedPrefix + command} <item> <jumlah> @${senderKey.split("@")[0]}

_Trade akan otomatis dibatalkan dalam 60 detik._`

  await conn.reply(m.chat, caption, m, {
    contextInfo: { mentionedJid: [senderKey, quotedKey] },
  })
}

handler.help = ["trade"]
handler.tags = ["rpg"]
handler.command = /^(trade)$/i
handler.register = true
handler.group = true
handler.rpg = true
export default handler
