import { toRupiah, msToTime } from "../../lib/func.js"

let handler = async (m, { senderKey, conn, user }) => {
  let accountCreated = msToTime(user.created)
  let name = user.registered ? user.name : m.name
  let caption = `
Name : ${name}
Rank : ${user.rank}
UID : ${senderKey.split("@")[0]}
Email : ${user.email ? user.email : "Belum Terdaftar"}
Saldo : Rp ${toRupiah(user.deposit)}
Tanggal Pembuatan Akun : 
${accountCreated}

_Kami berkomitmen untuk menjaga kerahasiaan akun Anda dengan sangat baik dan memastikan informasi pribadi Anda tetap aman._
`.trim()
  if (m.isGroup) {
    await m.reply("Info Account Telah Dikirim ke Private Chat Anda")
    await conn.reply(senderKey, caption)
  } else {
    await conn.reply(senderKey, caption, m)
  }
}
handler.help = ["account"]
handler.tags = ["topup"]
handler.command = /^(acc(ount)?)$/i
handler.botUtama = true
export default handler
