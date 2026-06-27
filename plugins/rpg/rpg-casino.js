import { toRupiah } from "../../lib/func.js"

let handler = async (m, { senderKey, conn, args, usedPrefix }) => {
  conn.casino = conn.casino ? conn.casino : {}
  if (m.chat in conn.casino) return m.reply("Woy sabar, meja casinonya masih dipake orang lain!")
  else conn.casino[m.chat] = true

  try {
    let user = global.db.data.users[senderKey]
    let count = args[0]
    count = count ? (/all/i.test(count) ? Math.floor(user.money / 2) : parseInt(count)) : 1000
    count = Math.max(1, count)

    if (args.length < 1) return conn.reply(m.chat, `Berapa taruhannya bang?\nContoh: ${usedPrefix}casino 10000\nContoh: ${usedPrefix}casino all`, m)

    if (user.money < count) {
      return conn.reply(m.chat, `Uang (Money) lu ga cukup buat main casino! Kerja dulu sono bang!`, m)
    }

    // Pindah ke money
    user.money -= count

    // Win rate bot ~45-55%
    let randomaku = Math.floor(Math.random() * 100)
    let randomkamu = Math.floor(Math.random() * 95) // house edge minor

    let resText = `🎰 *LAS VEGAS CASINO* 🎰\n\n`
    resText += `🎟️ *Taruhan:* ${toRupiah(count)} Money\n`
    resText += `*👤 Roll Lu:* ${randomkamu}\n`
    resText += `*🤖 Roll Bandar:* ${randomaku}\n\n`

    if (randomaku > randomkamu) {
      resText += `❌ *KALAH CUK!*\nBandar menang, uang lu lenyap ditelan Casino.`
    } else if (randomaku < randomkamu) {
      user.money += count * 2
      resText += `🌟 *JACKPOT! LU MENANG!*\nBandar mewek! Uang lu berlipat ganda dapat +${toRupiah(count * 2)} Money.`
    } else {
      user.money += count
      resText += `⚖️ *SERI / DRAW!*\nUang taruhan lu dibalikin.`
    }

    conn.reply(m.chat, resText, m)
  } catch (e) {
    console.log(e)
    m.reply("Casino error, tutup sementara.")
  } finally {
    delete conn.casino[m.chat]
  }
}

handler.help = ["casino"]
handler.tags = ["rpg"]
handler.command = /^(casino)$/i
handler.register = true
handler.group = true
handler.rpg = true
export default handler
