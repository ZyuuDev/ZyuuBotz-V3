import { msToDuration } from "../../lib/func.js"

let handler = async (m, { senderKey }) => {
  let user = global.db.data.users[senderKey]
  let cooldown = 36000000 // 10 jam
  let timePassed = new Date() - (user.lockBankCD || 0)

  if (timePassed < cooldown) {
    return m.reply(`🔒 Firewall bank lu lagi aktif bos! Sistem kekunci selama ⏲️ ${msToDuration(cooldown - timePassed)} kedepan biar aman dari hacker.`)
  }

  user.lockBankCD = new Date() * 1
  m.reply("🔒 *MODE AMAN DIAKTIFKAN*\nLu baru aja masang gembok tambahan di brankas ATM & enkripsi 2FA. Akun bank lu skrng kebal dari *hackbank* selama 10 jam kedepan!")
}

handler.help = ["lockbank"]
handler.tags = ["rpg", "premium"]
handler.command = ["lockbank"]
handler.rpg = true
handler.group = true
handler.premium = true
export default handler
