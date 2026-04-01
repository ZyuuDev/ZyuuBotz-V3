import { checkUser } from "../../lib/checkUser.js"
import { msToTime, msToDuration, toSHA256 } from "../../lib/func.js"

let handler = async (m, { conn }) => {
  let target = m.mentionedJid[0] ? m.mentionedJid[0] : m.quoted ? m.quoted.sender : false

  if (!target) return m.reply("Tag User Yang Ingin Diselesaikan Transaksinya")

  const userJid = await checkUser(conn, target)
  const catatan = m.quoted ? m.quoted.text : "Tidak Ada Catatan"
  const id = toSHA256(userJid + m.chat + "prosesTransaksi" + catatan)

  const chat = global.db.data.chats[m.chat]
  if (!chat.prosesTransaksi) chat.prosesTransaksi = {}

  if (!chat.prosesTransaksi[id]) return m.reply(`User ${await conn.tagUser(userJid)} Tidak Sedang Dalam Proses Transaksi`)

  const trx = chat.prosesTransaksi[id]

  const caption = `
*「 SELESAI TRANSAKSI 」*

Transaksi Oleh : ${await conn.tagUser(trx.by)}
User : ${await conn.tagUser(trx.to)}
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
