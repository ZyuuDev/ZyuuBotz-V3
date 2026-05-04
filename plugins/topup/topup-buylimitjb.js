import { toRupiah } from "../../lib/func.js"

const HARGA_PER_HARI = 500

let handler = async (m, { senderKey, conn, args, usedPrefix, command }) => {
  conn.pembayaran = conn.pembayaran || {}

  if (!args[0]) return m.reply(
    `Limit JB digunakan untuk menjalankan bot WhatsApp kamu melalui fitur Jadibot.\n` +
    `Setiap 1 hari = 1 hari aktif bot kamu berjalan.\n\n` +
    `Harga  : Rp ${toRupiah(HARGA_PER_HARI)} / hari\n` +
    `Min    : 1 hari\n` +
    `Maks   : 1000 hari\n\n` +
    `Contoh beli 10 hari (Rp ${toRupiah(HARGA_PER_HARI * 10)}):\n` +
    `${usedPrefix + command} 10`
  )

  const jumlah = parseInt(args[0].replace(/[^0-9]/g, ""))
  if (isNaN(jumlah) || jumlah < 1) return m.reply(
    `Masukkan jumlah hari yang valid, minimal 1 hari.\n\nContoh:\n${usedPrefix + command} 10`
  )
  if (jumlah > 1000) return m.reply(
    `Maksimal pembelian 1000 hari sekaligus.\n\nContoh:\n${usedPrefix + command} 30`
  )

  const harga = HARGA_PER_HARI * jumlah

  await conn.textList(
    m.chat,
    `Konfirmasi Pembelian Limit JB\n\n` +
    `Jumlah : ${jumlah} hari\n` +
    `Harga  : Rp ${toRupiah(harga)}\n\n` +
    `Pilih metode pembayaran:`,
    false,
    [
      [`${usedPrefix}pembayaran limitjb${jumlah}|${senderKey}|${harga}|Pembelian Limit JB|deposit`, "1", "Deposit\nBayar menggunakan saldo deposit"],
      [`${usedPrefix}pembayaran limitjb${jumlah}|${senderKey}|${harga}|Pembelian Limit JB|qris`, "2", "QRIS\nBayar menggunakan QRIS"],
    ],
    m,
  )
}

handler.help = ["buylimitjb"]
handler.tags = ["topup"]
handler.command = /^(buylimit(jb|jadibot))$/i
handler.botUtama = true

export default handler
