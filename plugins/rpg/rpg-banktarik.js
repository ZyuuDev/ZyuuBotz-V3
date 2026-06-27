import { toRupiah } from "../../lib/func.js"

let handler = async (m, { conn, command, args, senderKey }) => {
  let user = global.db.data.users[senderKey]
  let all = command.replace(/^tarik/i, "")
  let count = all ? all : args[0]
  count = count ? (/all/i.test(count) ? user.bank : parseInt(count)) : args[0] ? parseInt(args[0]) : 1
  count = Math.max(1, count)

  if (user.atm == 0) return m.reply("💳 Lu belum punya kartu ATM bang. Ga bisa narik cash.")
  if (user.bank >= count) {
    user.bank -= count
    user.money += count
    conn.reply(m.chat, `✅ *TARIK TUNAI SUKSES*\nBerhasil narik uang dari ATM sebesar *${toRupiah(count)} Money*.`, m)
  } else {
    conn.reply(m.chat, `❌ Saldo ATM lu kaga cukup buat narik *${toRupiah(count)}* bos! Saldo u sisa: ${toRupiah(user.bank)}`, m)
  }
}
handler.help = ["tarik"]
handler.tags = ["rpg"]
handler.command = /^tarik([0-9]+)|tarik|tarikall$/i
handler.group = true
handler.rpg = true
export default handler
