import { toRupiah, msToTime } from "../../lib/func.js"

let handler = async (m, { senderKey, conn, user }) => {
  let accountCreated = msToTime(user.created)
  let name = user.registered ? user.name : m.name
  let caption = `
*INFO AKUN SAYA*

Nama   : ${name}
Rank   : ${user.rank}
UID    : ${senderKey.split("@")[0]}
Email  : ${user.email ? user.email : "Belum terdaftar"}
Saldo  : Rp ${toRupiah(user.deposit)}
Bergabung : ${accountCreated}

_Info akun ini hanya bisa dilihat oleh kamu sendiri dan tidak dibagikan ke siapapun._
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
