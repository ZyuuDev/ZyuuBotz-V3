import { canon, digit } from "./jadibot-main.js"

let handler = async (m, { conn, args, usedPrefix, command, isMods, user, senderKey }) => {
  if (conn.user?.jid && global.conn?.user?.jid && conn.user.jid !== global.conn.user.jid) {
    return conn.reply(m.chat, "Perintah ini hanya di bot utama.", m)
  }

  const num = canon(args[0] || "")
  const days = parseInt(args[1].replace(/[^0-9]/g, "")) || 1

  if (!num) return conn.reply(m.chat, `Kamu harus memasukan nomor jadibot. \n\nContoh:\n${usedPrefix + command} 6281234567890 30d`, m)
  if (!days || isNaN(days)) return conn.reply(m.chat, `Kamu harus memasukan durasi perpanjangan dalam hari. \n\nContoh:\n${usedPrefix + command} 6281234567890 30d`, m)

  const bot = global.db.data.bots

  if (!bot.jadibot[num]) return conn.reply(m.chat, `Data jadibot ${num} tidak ditemukan.`, m)
  if (!isMods && bot.jadibot[num].owner !== senderKey) return conn.reply(m.chat, `Kamu bukan owner dari jadibot ${num}`, m)

  const child = global.conns.find((c) => digit(c.__number || c.user?.id || "") === num)
  if (!child) return conn.reply(m.chat, `Jadibot ${num} tidak ditemukan.`, m)

  if (user.limitjb < days) return conn.reply(m.chat, `Limit jadibot kamu tidak mencukupi untuk memperpanjang ${days} hari.`, m)

  user.limitjb -= days

  if (!bot.jadibot[num].expiredAt || bot.jadibot[num].expiredAt < Date.now()) {
    bot.jadibot[num].expiredAt = Date.now() + days * 86400000
  } else {
    bot.jadibot[num].expiredAt += days * 86400000
  }

  const expDate = new Date(bot.jadibot[num].expiredAt).toLocaleString("id-ID")
  await conn.reply(m.chat, `✅ Jadibot ${num} diperpanjang ${days} hari.\n📅 Berlaku hingga: ${expDate}\n💰 Sisa limit: ${user.limitjb}JB`, m)
}

handler.help = ["perpanjangbot"]
handler.tags = ["jadibot"]
handler.command = /^(perpanjangbot|perpanjangjadibot)$/i
export default handler
