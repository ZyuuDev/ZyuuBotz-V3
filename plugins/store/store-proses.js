import { checkUser } from "../../lib/checkUser.js"
import { msToTime, toSHA256 } from "../../lib/func.js"

let handler = async (m, { conn, senderKey, text }) => {
  let target = m.mentionedJid[0] ? m.mentionedJid[0] : m.quoted ? m.quoted.sender : false

  if (!target) return m.reply("Tag User Yang Ingin Diproses Transaksinya")

  const userJid = await checkUser(conn, target)
  const catatan = m.quoted ? m.quoted.text : "Tidak Ada Catatan"
  const id = toSHA256(userJid + m.chat + "prosesTransaksi" + catatan)

  const chat = global.db.data.chats[m.chat]
  if (!chat.prosesTransaksi) chat.prosesTransaksi = {}

  if (chat.prosesTransaksi[id]) return m.reply(`User ${await conn.tagUser(userJid)} Sedang Dalam Proses Transaksi`)

  chat.prosesTransaksi[id] = {
    waktu: Date.now(),
    by: senderKey,
    to: userJid,
    chat: m.chat,
    catatan: catatan,
    group: await conn.getName(m.chat),
  }

  const caption = `
*「 PROSES TRANSAKSI 」*
  
Transaksi Oleh : ${await conn.tagUser(senderKey)}
User : ${await conn.tagUser(userJid)}
Waktu Mulai : ${msToTime(chat.prosesTransaksi[id].waktu)}

Catatan : ${catatan}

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
