import { checkUser } from "../../lib/checkUser.js"
import { msToTime, msToDuration } from "../../lib/func.js"

let handler = async (m, { conn }) => {
  let target = m.mentionedJid[0] ? m.mentionedJid[0] : m.quoted ? m.quoted.sender : false

  if (!target) return m.reply("Tag User Yang Ingin Diselesaikan Transaksinya")

  const id = await checkUser(conn, target)

  const chat = global.db.data.chats[m.chat]

  if (!chat.prosesTransaksi[id]) return m.reply(`User ${await conn.tagUser(id)} Tidak Sedang Dalam Proses Transaksi`)

  const caption = `
*「 SELESAI TRANSAKSI 」*

Transaksi Oleh : ${await conn.tagUser(chat.prosesTransaksi[id].by)}
User : ${await conn.tagUser(id)}
Waktu Mulai : ${msToTime(chat.prosesTransaksi[id].waktu)}
Waktu Selesai : ${msToTime(Date.now())}

Catatan : ${chat.prosesTransaksi[id].catatan}

_Transaksi Selesai dalam ${msToDuration(Date.now() - chat.prosesTransaksi[id].waktu)}_
`.trim()

  m.reply(caption)

  chat.prosesTransaksi[id].status = "selesai"
  chat.prosesTransaksi[id].waktuSelesai = Date.now()
}
handler.help = ["done"]
handler.tags = ["store"]
handler.command = /^(done|selesai)$/i
handler.group = true
handler.admin = true
export default handler
