import moment from "moment-timezone"
import { toRupiah, capitalize } from "../../lib/func.js"

let handler = async (m, { senderKey, conn }) => {
  let user = global.db.data.users[senderKey]
  let name = await conn.getName(senderKey)
  const history = user.historyTrx.sort((a, b) => a.time - b.time)
  if (!history.length) return m.reply("Kamu belum memiliki riwayat transaksi.")
  let caption = `
*RIWAYAT TRANSAKSI*

Nama  : ${name}
Saldo : Rp ${toRupiah(user.deposit)}
Total : ${history.length} transaksi

${history
  .map((v, i) => {
    let time = formattedDate(v.time)
    return `
*${i + 1}.* ${time}
Jenis   : ${capitalize(v.type)}
Nominal : Rp ${toRupiah(v.nominal)}
`.trim()
  })
  .join("\n\n")}
`.trim()
  m.reply(caption)
}
handler.help = ["history"]
handler.tags = ["topup"]
handler.command = /^(history)$/i
handler.botUtama = true
export default handler

function formattedDate(ms) {
  return moment(ms).tz(process.env.TIMEZONE).format("YYYY-MM-DD HH:mm")
}
