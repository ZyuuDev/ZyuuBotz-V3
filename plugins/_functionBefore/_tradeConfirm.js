import { toRupiah, capitalize } from "../../lib/func.js"

export async function before(m, { conn, senderKey }) {
  if (!/lid|@s.whatsapp.net/.test(senderKey)) return
  conn.trade = conn.trade ? conn.trade : {}

  let room = Object.values(conn.trade).find(
    (room) => room.status === "waiting_confirm" && room.chat === m.chat && (room.p1 === senderKey || room.p2 === senderKey)
  )

  if (!room) return
  if (!/^(y(a|es)?|n(o)?|tidak|cancel|batal)$/i.test(m.text)) return

  let emot = (v) => global.rpg.emoticon(v)
  let isAccept = /^y(a|es)?$/i.test(m.text)
  let isDecline = /^(n(o)?|tidak|cancel|batal)$/i.test(m.text)

  if (isDecline) {
    clearTimeout(room.waktu)
    await conn.reply(m.chat, `*Trade dibatalkan!* @${senderKey.split("@")[0]} menolak trade.`, m, {
      contextInfo: { mentionedJid: [senderKey] },
    })
    delete conn.trade[room.id]
    return !0
  }

  if (isAccept) {
    if (senderKey === room.p1) room.p1Confirm = true
    if (senderKey === room.p2) room.p2Confirm = true

    if (!room.p1Confirm || !room.p2Confirm) {
      let waitingFor = !room.p1Confirm ? room.p1 : room.p2
      await conn.reply(m.chat, `@${senderKey.split("@")[0]} setuju! Menunggu konfirmasi dari @${waitingFor.split("@")[0]}...`, m, {
        contextInfo: { mentionedJid: [senderKey, waitingFor] },
      })
      return !0
    }

    // Both confirmed — execute the trade
    clearTimeout(room.waktu)

    let p1User = global.db.data.users[room.p1]
    let p2User = global.db.data.users[room.p2]

    if (!p1User || !p2User) {
      await conn.reply(m.chat, `*Trade gagal!* Data user tidak ditemukan.`, m)
      delete conn.trade[room.id]
      return !0
    }

    // Validate both still have enough items
    if (p1User[room.p1Item] < room.p1Count) {
      await conn.reply(m.chat, `*Trade gagal!* @${room.p1.split("@")[0]} tidak memiliki cukup ${capitalize(room.p1Item)} ${emot(room.p1Item)}`, m, {
        contextInfo: { mentionedJid: [room.p1] },
      })
      delete conn.trade[room.id]
      return !0
    }

    if (p2User[room.p2Item] < room.p2Count) {
      await conn.reply(m.chat, `*Trade gagal!* @${room.p2.split("@")[0]} tidak memiliki cukup ${capitalize(room.p2Item)} ${emot(room.p2Item)}`, m, {
        contextInfo: { mentionedJid: [room.p2] },
      })
      delete conn.trade[room.id]
      return !0
    }

    // Snapshot
    let p1ItemBefore = p1User[room.p1Item]
    let p1ReceiveBefore = p1User[room.p2Item]
    let p2ItemBefore = p2User[room.p2Item]
    let p2ReceiveBefore = p2User[room.p1Item]

    // Swap
    p1User[room.p1Item] -= room.p1Count
    p2User[room.p1Item] += room.p1Count
    p2User[room.p2Item] -= room.p2Count
    p1User[room.p2Item] += room.p2Count

    // Verify
    let p1Valid = p1ItemBefore > p1User[room.p1Item] && p1ReceiveBefore < p1User[room.p2Item]
    let p2Valid = p2ItemBefore > p2User[room.p2Item] && p2ReceiveBefore < p2User[room.p1Item]

    if (p1Valid && p2Valid) {
      let p1Name = "@" + room.p1.split("@")[0]
      let p2Name = "@" + room.p2.split("@")[0]

      let caption = `*––––––『 𝚃𝚁𝙰𝙳𝙴 𝚂𝚄𝙺𝚂𝙴𝚂 』––––––*

${p1Name} memberikan *${toRupiah(room.p1Count)} ${capitalize(room.p1Item)}* ${emot(room.p1Item)} ke ${p2Name}
${p2Name} memberikan *${toRupiah(room.p2Count)} ${capitalize(room.p2Item)}* ${emot(room.p2Item)} ke ${p1Name}`

      await conn.reply(m.chat, caption, m, {
        contextInfo: { mentionedJid: [room.p1, room.p2] },
      })
    } else {
      // Rollback
      p1User[room.p1Item] = p1ItemBefore
      p1User[room.p2Item] = p1ReceiveBefore
      p2User[room.p2Item] = p2ItemBefore
      p2User[room.p1Item] = p2ReceiveBefore

      await conn.reply(m.chat, `*Trade gagal!* Terjadi kesalahan saat memproses transaksi.`, m)
    }

    delete conn.trade[room.id]
    return !0
  }

  return !0
}
