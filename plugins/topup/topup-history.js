import moment from "moment-timezone"

let handler = async (m, { senderKey, conn }) => {
  let user = global.db.data.users[senderKey]
  let name = user.registered ? user.name : await conn.getName(senderKey)
  const history = user.historyTrx.sort((a, b) => a.time - b.time)
  let caption = `
Nama : ${name}
Saldo : Rp.${toRupiah(user.deposit)}
Total Transaksi : ${history.length}

${history
  .map((v, i) => {
    let time = formattedDate(v.time)
    return `
*${i + 1}.* ${time}
Type : ${capitalize(v.type)}
Nominal : Rp.${toRupiah(v.nominal)}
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

function capitalize(word) {
  return word.charAt(0).toUpperCase() + word.substr(1)
}

let toRupiah = (number) => parseInt(number).toLocaleString().replace(/,/g, ".")

function formattedDate(ms) {
  return moment(ms).tz(process.env.TIMEZONE).format("YYYY-MM-DD HH:mm")
}
