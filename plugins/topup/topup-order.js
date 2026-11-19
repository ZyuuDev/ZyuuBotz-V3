import { getProduk, cekSaldo } from "../../lib/digiflazz.js"
import { toSHA256 } from "../../lib/func.js"
import fetch from "node-fetch"
import { toRupiah } from "../../lib/func.js"

let handler = async (m, { conn, usedPrefix, command, text }) => {
  let [code, number] = text.split("|")
  if (code && number) {
    code = code.toUpperCase().replace(/[^a-zA-Z0-9]/g, "")
    let item = await getProduk(code)
    if (!item) return m.reply("Kode Produk Tersebut Tidak Ditemukan!")
    if (!(item.buyer_product_status && item.seller_product_status)) return m.reply("Status item ini Tidak Ready!")
    let metadata = toSHA256(m.quoted?.text || "")
    let replyText = global.db.data.bots.replyText[metadata] || {}
    let head = `${number.startsWith("08") ? "Nomor" : "ID"} : ${number}`

    if (/MOBILE LEGENDS/i.test(item.brand)) {
      try {
        let numbers = number.match(/\d+/g)
        if (!numbers || numbers.length < 2) return m.reply(`ID Mobile Legends tidak valid! Pastikan formatnya ID(Server), contoh: 1234567(1234)`).then(() => (replyText.input = false))
        let id_game = numbers[0]
        let zone = numbers[1]
        number = numbers.join("")

        let nickname = ""
        try {
          let req = await fetch(`https://vipayment.net/api/game/ml?id=${id_game}&zone=${zone}`)
          let res = await req.json()
          if (res.result && res.data && res.data.nickname) {
            nickname = res.data.nickname
          }
        } catch (e) {}

        if (nickname) {
          head = `Nickname : *${nickname}*\nID : ${id_game}(${zone})`
        } else {
          head = `ID : ${id_game}(${zone})`
        }
      } catch (error) {
        console.error(error)
        return m.reply(`Terjadi kesalahan saat memeriksa ID ${item.brand}`).then(() => (replyText.input = false))
      }
    } else if (/FREE FIRE/i.test(item.brand)) {
      try {
        let id_game = number.match(/\d+/g)?.join("") || number
        number = id_game

        let nickname = ""
        try {
          let req = await fetch(`https://vipayment.net/api/game/ff?id=${id_game}`)
          let res = await req.json()
          if (res.result && res.data && res.data.nickname) {
            nickname = res.data.nickname
          }
        } catch (e) {}

        if (nickname) {
          head = `Nickname : *${nickname}*\nID : ${id_game}`
        } else {
          head = `ID : ${id_game}`
        }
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
