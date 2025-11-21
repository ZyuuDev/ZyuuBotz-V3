import { canon, digit } from "./jadibot-main.js"

let handler = async (m, { conn, args, usedPrefix, user, command, senderKey }) => {
  const days = parseInt(args[0]?.replace(/[^0-9]/g, "")) || 1
  let num = canon(args[1] || "")

  const jadibot = global.db.data.bots.jadibot

  if (!num) {
    const keys = Object.keys(jadibot).filter((v) => jadibot[v].owner === senderKey)
    if (keys.length > 1) {
      const list = await Promise.all(
        keys.map(async (v, i) => {
          return [`${usedPrefix + command} ${days} ${v}`, (i + 1).toString(), `${await conn.getName(v + "@s.whatsapp.net")} ( ${v} )`]
        })
      )
      await conn.textList(m.chat, `Silahkan Pilih Jadibot Yang Mau Diperpanjang.`, false, list, m)
    } else if (keys.length === 1) {
      num = keys[0]
    } else {
      return m.reply("Tidak ada sesi jadibot yang kamu miliki.")
    }
  }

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
handler.botUtama = true
export default handler
