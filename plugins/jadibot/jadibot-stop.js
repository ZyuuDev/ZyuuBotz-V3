import { stopChild, canon, digit } from "./jadibot-main.js"

let handler = async (m, { conn, text, usedPrefix, command, isMods, senderKey }) => {
  if (conn.user?.jid && global.conn?.user?.jid && conn.user.jid !== global.conn.user.jid) {
    return conn.reply(m.chat, "Perintah ini hanya di bot utama.", m)
  }

  const num = canon((text || "").trim())
  if (!num) return conn.reply(m.chat, `Kamu harus memasukan nomor jadibot. \n\nContoh:\n${usedPrefix + command} 6281234567890`, m)

  const bot = global.db.data.bots

  if (!bot.jadibot[num]) return conn.reply(m.chat, `Data jadibot ${num} tidak ditemukan.`, m)
  if (!isMods && bot.jadibot[num].owner !== senderKey) return conn.reply(m.chat, `Kamu bukan owner dari jadibot ${num}`, m)

  const child = global.conns.find((c) => digit(c.__number || c.user?.id || "") === num)
  if (!child) return conn.reply(m.chat, `Jadibot ${num} tidak ditemukan.`, m)

  await conn.reply(m.chat, `Mematikan jadibot ${num}…`, m)

  try {
    await stopChild(num, "stopped")
  } catch {}

  await conn.reply(m.chat, `Berhasil mematikan jadibot ${num}`, m)
}
handler.help = ["stopbot"]
handler.tags = ["jadibot"]
handler.command = /^(stopbot|stopjadibot)$/i
export default handler
