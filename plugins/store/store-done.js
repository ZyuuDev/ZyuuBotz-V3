import { checkUser } from "../../lib/checkUser.js"
import { msToTime, msToDuration } from "../../lib/func.js"

let handler = async (m, { conn }) => {
  let target = m.mentionedJid[0] ? m.mentionedJid[0] : m.quoted ? m.quoted.sender : false

  if (!target) return m.reply("Tag User Yang Ingin Diselesaikan Transaksinya")

  const id = await checkUser(conn, target)

  const chat = global.db.data.chats[m.chat]
  if (!chat.prosesTransaksi) chat.prosesTransaksi = {}

  if (!chat.prosesTransaksi[id]) return m.reply(`User ${await conn.tagUser(id)} Tidak Sedang Dalam Proses Transaksi`)

  const trx = chat.prosesTransaksi[id]

  const caption = `
*「 SELESAI TRANSAKSI 」*

Transaksi Oleh : ${await conn.tagUser(trx.by)}
User : ${await conn.tagUser(id)}
Waktu Mulai : ${msToTime(trx.waktu)}
Waktu Selesai : ${msToTime(Date.now())}

Catatan : ${trx.catatan}

_Transaksi Selesai dalam ${msToDuration(Date.now() - trx.waktu)}_
`.trim()

  m.reply(caption)

  delete chat.prosesTransaksi[id]
}
handler.help = ["done"]
handler.tags = ["store"]
handler.command = /^(done|selesai)$/i
handler.group = true
handler.admin = true
export default handler

