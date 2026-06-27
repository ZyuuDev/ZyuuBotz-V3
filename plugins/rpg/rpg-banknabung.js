import { toRupiah } from "../../lib/func.js"

let handler = async (m, { conn, command, args, senderKey }) => {
  let user = global.db.data.users[senderKey]
  let all = command.replace(/^atm/i, "")
  let count = all ? all : args[0]
  count = count ? (/all/i.test(count) ? user.money : parseInt(count)) : args[0] ? parseInt(args[0]) : 1
  count = Math.max(1, count)

  if (user.atm == 0) return m.reply("💳 Lu belum punya kartu ATM bang. Craft dulu sono (.craft atm)")
  if (user.bank >= user.fullatm) return m.reply("🏦 Kapasitas bank lu udah mentok maksimal!")
  if (count > user.fullatm - user.bank) return m.reply(`🏦 Limit nabung lu cuma sisa ${toRupiah(user.fullatm - user.bank)} lagi.`)

  if (user.money >= count) {
    user.money -= count
    user.bank += count
    conn.reply(m.chat, `✅ *SETOR TUNAI SUKSES*\nBerhasil nabung uang lu sebesar *${toRupiah(count)} Money* ke rekening bank.`, m)
  } else {
    conn.reply(m.chat, `❌ Duit lu di dompet ga nyampe *${toRupiah(count)}* bos! Mending mulung dulu sana.`, m)
  }
}
handler.help = ["atm"]
handler.tags = ["rpg"]
handler.command = /^(atm([0-9]+)|atm|atmall)$/i
handler.rpg = true
handler.group = true
export default handler
