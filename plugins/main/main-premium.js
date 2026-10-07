import fs from "fs"
import { toRupiah, msToDuration } from "../../lib/func.js"

let premiumPrice = []
try {
  premiumPrice = JSON.parse(fs.readFileSync("./json/premiumPrice.json", "utf-8"))
} catch (error) {
  console.error("Error loading premiumPrice.json:", error)
}

let handler = async (m, { conn, text, usedPrefix, command, senderKey }) => {
  if (premiumPrice.length === 0) {
    return m.reply("Daftar harga premium sedang tidak tersedia. Silakan hubungi owner.")
  }

  const user = global.db.data.users[senderKey]
  const arg = text?.trim()

  if (!arg) {
    const isPremium = user?.premium && user.premiumTime > Date.now()
    const statusText = isPremium ? `Masa aktif premium kamu tersisa: *${msToDuration(user.premiumTime - Date.now())}*` : "Status: *Kamu saat ini bukan User Premium*"

    const list = premiumPrice.map((v) => [
      `${usedPrefix + command} ${v.index}`,
      v.index.toString(),
      `Premium ${v.durasi} Hari\nRp ${toRupiah(v.price)}`,
    ])

    const caption = `*PREMIUM BOT*\n\n${statusText}\n\nSilakan pilih paket premium di bawah untuk melanjutkan:`
    return await conn.textList(m.chat, caption, false, list, m)
  }

  const parsedArg = parseInt(arg)
  const prem = premiumPrice.find((v) => v.index === parsedArg || v.durasi === parsedArg)
  if (!prem) {
    return m.reply(`Paket premium "${arg}" tidak ditemukan.\nKetik *${usedPrefix + command}* untuk melihat daftar paket.`)
  }

  const caption = `*Premium ${prem.durasi} Hari*\n\nDurasi: ${prem.durasi} Hari\nHarga: Rp ${toRupiah(prem.price)}\n\nSilakan pilih metode pembayaran:`

  await conn.textList(
    m.chat,
    caption,
    false,
    [
      [`${usedPrefix}pembayaran prem${prem.durasi}|${senderKey.split("@")[0]}|${prem.price}|Premium ${prem.durasi} Hari|qris`, "1", "QRIS"],
      [`${usedPrefix}pembayaran prem${prem.durasi}|${senderKey.split("@")[0]}|${prem.price}|Premium ${prem.durasi} Hari|deposit`, "2", "Deposit"],
    ],
    m,
  )
}
handler.help = ["premium"]
handler.tags = ["main"]
handler.command = /^(premium)$/i

export default handler
