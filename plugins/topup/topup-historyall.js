import { timeAgo, toRupiah } from "../../lib/func.js"

let handler = async (m, { conn, usedPrefix, command, text }) => {
  let user = global.db.data.users
  let dataUser = Object.entries(user)
  let result = []

  for (let [number, value] of dataUser) {
    if (typeof value.historyTrx != "object") continue
    let dataHistory = Object.values(value.historyTrx)

    for (let history of dataHistory) {
      if (/refund/i.test(history.type)) continue
      result.push({
        jid: number,
        ...history,
      })
    }
  }

  result.sort((a, b) => b.time - a.time)

  if (!result.length) return m.reply("Belum ada riwayat transaksi dari semua pengguna.")

  let caption = `*RIWAYAT SEMUA TRANSAKSI*\nTotal: ${result.length} transaksi\n\n`

  for (let i = 0; i < result.length; i++) {
    let v = result[i]
    caption +=
      `
*${i + 1}.* ${v.jid.slice(0, 6)}..
Jenis   : ${v.type}
Nominal : Rp ${toRupiah(v.nominal)}
Waktu   : ${timeAgo(v.time)}
`.trim() + "\n\n"
  }

  m.reply(caption.trim())
}
handler.help = ["historyall"]
handler.tags = ["topup"]
handler.command = /^(historyall)$/i
handler.botUtama = true
export default handler
