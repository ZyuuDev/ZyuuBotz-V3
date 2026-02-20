import { checkUser } from "../../lib/checkUser.js"
import { msToTime } from "../../lib/func.js"

let handler = async (m, { conn, senderKey, text }) => {
  let target = m.mentionedJid[0] ? m.mentionedJid[0] : m.quoted ? m.quoted.sender : false

  if (!target) return m.reply("Tag User Yang Ingin Diproses Transaksinya")

  const id = await checkUser(conn, target)

  const chat = global.db.data.chats[m.chat]

  if (chat.prosesTransaksi[id]) return m.reply(`User ${await conn.tagUser(id)} Sedang Dalam Proses Transaksi`)

  chat.prosesTransaksi[id] = {
    status: "proses",
    waktu: Date.now(),
    waktuSelesai: 0,
    by: senderKey,
    to: id,
    chat: m.chat,
    catatan: text ? text : m.quoted ? m.quoted.text : "Tidak Ada Catatan",
    group: await conn.getName(m.chat),
  }

  const caption = `
*「 PROSES TRANSAKSI 」*
  
Transaksi Oleh : ${await conn.tagUser(senderKey)}
User : ${await conn.tagUser(id)}
Waktu Mulai : ${msToTime(chat.prosesTransaksi[id].waktu)}

Catatan : ${text ? text : m.quoted ? m.quoted.text : "Tidak Ada Catatan"}

_Untuk menyelesaikan transaksi, silahkan kirim perintah_ *.done*
`.trim()

  m.reply(caption)
}
handler.help = ["proses"]
handler.tags = ["store"]
handler.command = /^(proses)$/i
handler.admin = true
handler.group = true
export default handler
