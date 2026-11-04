import { getProduk, cekSaldo } from "../../lib/digiflazz.js"
import { toSHA256 } from "../../lib/func.js"
import fetch from "node-fetch"
import { toRupiah } from "../../lib/func.js"

let handler = async (m, { conn, usedPrefix, command, text }) => {
  let [code, number] = text.split("|")
  if (code && number) {
    let item = await getProduk(code)
    if (!item) return m.reply("Kode Produk Tersebut Tidak Ditemukan!")
    if (!(item.buyer_product_status && item.seller_product_status)) return m.reply("Status item ini Tidak Ready!")
    let metadata = toSHA256(m.quoted?.text || "")
    let replyText = global.db.data.bots.replyText[metadata] || {}
    let head = `${number.startsWith("08") ? "Nomor" : "ID"} : ${number}`

    if (/MOBILE LEGENDS/i.test(item.brand)) {
      try {
        let numbers = number.match(/\d+/g)
        if (numbers.length < 2) return m.reply(`ID Mobile Legends tidak valid!`).then(() => (replyText.input = false))
        head = `ID : ${number}`
        number = numbers.join("")
      } catch (error) {
        console.error(error)
        return m.reply(`Terjadi kesalahan saat memeriksa ID ${item.brand}`).then(() => (replyText.input = false))
      }
    } else if (/FREE FIRE/i.test(item.brand)) {
      try {
        head = `ID : ${number}`
      } catch (error) {
        console.error(error)
        return m.reply(`Terjadi kesalahan saat memeriksa ID ${item.brand}`).then(() => (replyText.input = false))
      }
    } else if (/Genshin Impact/i.test(item.brand)) {
      try {
        let req = await fetch(global.API("https://enka.network", `/api/uid/${number}`))
        let json = await req.json()
        head = `Nickname : ${json.playerInfo.nickname}`
        number = `${number}`
      } catch (error) {
        console.error(error)
        return m.reply(`Terjadi kesalahan saat memeriksa ID ${item.brand}`).then(() => (replyText.input = false))
      }
    } else if (/Call of Duty MOBILE/i.test(item.brand)) {
      try {
        head = `ID : ${number}`
      } catch (error) {
        console.error(error)
        return m.reply(`Terjadi kesalahan saat memeriksa ID ${item.brand}`).then(() => (replyText.input = false))
      }
    }

    await conn.textList(
      m.chat,
      `*Konfirmasi Pesanan*

${head}
Produk : ${item.product_name}
Harga  : Rp ${toRupiah(item.price)}

Pilih metode pembayaran:`,
      false,
      [
        [`${usedPrefix}pembayaran ${code}|${number}|${item.price}|${item.product_name}|qris`, "1", "QRIS"],
        [`${usedPrefix}pembayaran ${code}|${number}|${item.price}|${item.product_name}|deposit`, "2", "Deposit"],
      ],
      m,
    )
  } else {
    if (!code) return m.reply(`Masukkan kode produk yang ingin dipesan.
Kode bisa dilihat dari *${usedPrefix}topup* atau *${usedPrefix}cekproduk*.

Contoh: ${usedPrefix + command} ML5`)
    let item = await getProduk(code)
    if (!item) return m.reply("Kode produk tidak ditemukan. Pastikan kode produk sudah benar.")
    if (!(item.buyer_product_status && item.seller_product_status)) return m.reply("Produk ini sedang tidak tersedia (Tidak Ready). Silakan coba produk lain.")
    if (parseInt(item.price) > (await cekSaldo()).data.deposit) return m.reply("Produk ini sedang tidak dapat diproses. Silakan hubungi owner atau coba beberapa saat lagi.")
    let footer = `${/MOBILE LEGEND/i.test(item.brand) ? "Format ID: 12345678 (2314) — ID diikuti zona server dalam tanda kurung." : ""}

Balas/Reply pesan ini dengan ID atau Nomor tujuan kamu.
_Pastikan ID/Nomor sudah benar sebelum melanjutkan._
`.trim()
    await conn.textInput(m.chat, `Kamu akan membeli *${item.product_name}*\nHarga: *Rp ${toRupiah(item.price)}*\n\n${footer}`, false, `${usedPrefix + command} ${code}|INPUT`, m)
  }
}

handler.command = /^(order)$/i
handler.botUtama = true
export default handler
