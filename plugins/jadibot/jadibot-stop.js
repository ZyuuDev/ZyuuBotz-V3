import { stopChild, canon } from "./jadibot-main.js"

let handler = async (m, { conn, text, usedPrefix, command, isMods, user }) => {
  if (conn.user?.jid && global.conn?.user?.jid && conn.user.jid !== global.conn.user.jid) {
    return conn.reply(m.chat, "Perintah ini hanya di bot utama.", m)
  }

  const num = canon(text || "")
  if (!num) return conn.reply(m.chat, `Kamu harus memasukan nomor jadibot. \n\nContoh:\n${usedPrefix + command} 6281234567890`, m)

  const isMyBot = !isMods && user.jadibotList.find((v) => v.nomor === num)
  if (!isMyBot) return conn.reply(m.chat, `Kamu tidak memiliki akses untuk menghentikan jadibot dengan nomor ${num}`, m)

  const child = global.conns.find((c) => digit(c.__number || c.user?.id || "") === num)
  if (!child) return conn.reply(m.chat, `Jadibot ${num} tidak ditemukan.`, m)

  await conn.reply(m.chat, `Mematikan jadibot ${num}…`, m)

  try {
    await stopChild(num, "stopped")
  } catch {}

  await conn.reply(m.chat, `Berhasil mematikan jadibot ${num} dan menghapus sesi.`, m)
}
handler.help = ["stopbot"]
handler.tags = ["jadibot"]
handler.command = /^(stopbot|stopjadibot)$/i
export default handler
