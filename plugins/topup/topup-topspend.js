import { toRupiah } from "../../lib/func.js"

let handler = async (m, { conn, usedPrefix, command, text }) => {
  let user = global.db.data.users
  let dataUser = Object.entries(user)
  let result = []

  for (let [number, value] of dataUser) {
    if (typeof value.historyTrx != "object") continue
    let dataHistory = Object.values(value.historyTrx)
    let total = 0
    for (let history of dataHistory) {
      if (/refund|deposit/i.test(history.type)) continue
      total += +history.nominal
    }
    result.push({
      jid: number,
      total,
    })
  }

  result = result.filter((v) => v.total > 0)
  result.sort((a, b) => +b.total - +a.total)

  if (!result.length) return m.reply("Belum ada data pengeluaran pengguna.")

  let caption = `*TOP SPENDER*\nTotal pengguna: ${result.length}\n\n`
  for (let i = 0; i < result.length; i++) {
    let v = result[i]
    caption +=
      `
*${i + 1}.* ${v.jid.slice(0, 6)}..
Total Belanja : Rp ${toRupiah(v.total)}
`.trim() + "\n\n"
  }

  m.reply(caption.trim())
}
handler.help = ["topspend"]
handler.tags = ["topup"]
handler.command = /^(topspend(er)?)$/i
handler.botUtama = true
export default handler
