import { msToTime, msToDuration } from "../../lib/func.js"

let handler = async (m, { conn, text }) => {
  const page = parseInt(text) || 1

  const chat = global.db.data.chats[m.chat]
  const transaksiList = Object.values(chat.prosesTransaksi)
  if (transaksiList.length === 0) return m.reply("Tidak ada transaksi di grup ini")
  transaksiList.sort((a, b) => a.waktu - b.waktu).slice((page - 1) * 10, page * 10)

  let caption = `*「 LIST TRANSAKSI 」*\n\n`
  caption += `Page *${page} / ${Math.ceil(transaksiList.length / 10)}*\n\n`
  for (let i = 0; i < transaksiList.length; i++) {
    let v = transaksiList[i]
    caption += `*${i + 1}.* ${msToTime(v.waktu)}\n`
    caption += `User : ${await conn.tagUser(v.to)}\n`
    caption += `Status : ${v.status}\n`
    caption += `Waktu Selesai : ${v.waktuSelesai ? msToDuration(v.waktuSelesai - v.waktu) : "Belum Selesai"}\n`
    caption += `Catatan : ${v.catatan}\n\n`
  }

  m.reply(caption.trim())
}
handler.help = ["listtransaksi"]
handler.tags = ["store"]
handler.command = /^(listtransaksi)$/i
handler.group = true
handler.admin = true
export default handler
