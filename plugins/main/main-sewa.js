import fs from "fs"
import { toRupiah, msToDuration } from "../../lib/func.js"

let sewaPrice = []
try {
  sewaPrice = JSON.parse(fs.readFileSync("./json/sewaPrice.json", "utf-8"))
} catch (error) {
  console.error("Error loading sewaPrice.json:", error)
}

let handler = async (m, { conn, text, usedPrefix, command }) => {
  if (!m.isGroup) {
    const ownerList = global.config.owner.map(([jid, name]) => `*${name}*: https://wa.me/${jid}`).join("\n")
    return m.reply(`Untuk menyewa bot:\n1. Masukkan bot ke grup kamu.\n2. Ketik *${usedPrefix + command}* di dalam grup tersebut.\n3. Pilih paket dan metode pembayaran (QRIS / Deposit).\n\nJika butuh bantuan, hubungi owner:\n${ownerList}`)
  }

  if (sewaPrice.length === 0) {
    return m.reply("Daftar harga sewa sedang tidak tersedia. Silakan hubungi owner.")
  }

  const chat = global.db.data.chats[m.chat]
  const arg = text?.trim()

  if (!arg) {
    const isRented = chat?.expired && chat.expired > Date.now()
    const statusText = isRented ? `Masa aktif grup tersisa: *${msToDuration(chat.expired - Date.now())}*` : "Status: *Bot saat ini belum disewa di grup ini*"

    const list = sewaPrice.map((v) => [
      `${usedPrefix + command} ${v.index}`,
      v.index.toString(),
      `Sewa ${v.durasi} Hari\nRp ${toRupiah(v.price)}`,
    ])

    const caption = `*SEWA BOT*\n\n${statusText}\n\nSilakan pilih paket sewa di bawah untuk melanjutkan:`
    return await conn.textList(m.chat, caption, false, list, m)
  }

  const parsedArg = parseInt(arg)
  const sewa = sewaPrice.find((v) => v.index === parsedArg || v.durasi === parsedArg)
  if (!sewa) {
    return m.reply(`Paket sewa "${arg}" tidak ditemukan.\nKetik *${usedPrefix + command}* untuk melihat daftar paket.`)
  }

  const caption = `*Sewa Bot ${sewa.durasi} Hari*\n\nDurasi: ${sewa.durasi} Hari\nHarga: Rp ${toRupiah(sewa.price)}\n\nSilakan pilih metode pembayaran:`

  await conn.textList(
    m.chat,
    caption,
    false,
    [
      [`${usedPrefix}pembayaran sewappj${sewa.durasi}|${m.chat}|${sewa.price}|Sewa Bot ${sewa.durasi} Hari|qris`, "1", "QRIS"],
      [`${usedPrefix}pembayaran sewappj${sewa.durasi}|${m.chat}|${sewa.price}|Sewa Bot ${sewa.durasi} Hari|deposit`, "2", "Deposit"],
    ],
    m,
  )
}
handler.help = ["sewabot"]
handler.tags = ["main"]
handler.command = /^sewa(bot)?$/i

export default handler