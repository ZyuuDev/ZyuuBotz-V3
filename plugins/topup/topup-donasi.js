import { createQris } from "../../lib/midtrans.js"
import moment from "moment-timezone"
import { toRupiah } from "../../lib/func.js"

let handler = async (m, { senderKey, conn, command, usedPrefix, text }) => {
  conn.pembayaran = conn.pembayaran || {}

  if (!process.env.MIDTRANS_SERVER_KEY || !process.env.MIDTRANS_CLIENT_KEY) {
    return m.reply("Fitur ini tidak dapat digunakan karena Midtrans belum diatur")
  }

  if (/cancel/i.test(text)) {
    if (typeof conn.pembayaran[senderKey] === "undefined") return m.reply("Kamu tidak memiliki transaksi yang sedang berjalan.")
    await m.reply("Transaksi berhasil dibatalkan.")
    await conn.sendMessage(m.chat, { delete: conn.pembayaran[senderKey].key })
    clearTimeout(conn.pembayaran[senderKey].expired)
    delete conn.pembayaran[senderKey]
    return
  } else if (isNaN(text)) {
    return m.reply(`Masukkan nominal donasi dalam angka.

Contoh: ${usedPrefix + command} 10000`)
  }

  if (!text) return m.reply(`Terima kasih telah berminat untuk berdonasi!

Masukkan nominal donasi kamu.
Min  : Rp 1.000
Maks : Rp 10.000.000

Contoh: ${usedPrefix + command} 10000`)
  if (senderKey in conn.pembayaran) return m.reply(`Kamu masih memiliki transaksi yang belum selesai.
Ketik *${usedPrefix + command} cancel* untuk membatalkannya terlebih dahulu.`)
  if (text < 1000) return m.reply("Minimal donasi adalah Rp 1.000.")
  if (text > 10000000) return m.reply("Maksimal donasi adalah Rp 10.000.000.")

  let refID = generateRefID()
  let harga = parseInt(text)

  let qris = await createQris(harga, refID)

  let caption = `
*TRANSAKSI DONASI DIBUAT*

Nominal : Rp ${toRupiah(harga)}
Jenis   : Donasi
Dibuat  : ${formattedDate(Date.now())}
Expired : 15 menit

_Scan QRIS di atas dengan nominal tepat *Rp ${toRupiah(harga)}*._
_Transaksi akan otomatis dikonfirmasi setelah pembayaran berhasil._
_Jangan lebih atau kurang dari nominal yang tertera._
`.trim()

  const sent = await conn.textOptions(m.chat, caption, qris.actions[0].url, [[`${usedPrefix + command} cancel`, "Cancel"]], m)

  conn.pembayaran[senderKey] = {
    key: sent.key,
    chat: m.chat,
    type: "donasi",
    refID,
    code: "donasi",
    produk: "donasi",
    harga,
    number: senderKey.split("@")[0],
    time: Date.now(),
    expired: setTimeout(
      async () => {
        try {
          await m.reply("Transaksi telah Expired!")
          await conn.sendMessage(m.chat, { delete: sent.key })
        } catch (err) {
          console.error("Error handling expired donasi transaction:", err)
        } finally {
          if (conn.pembayaran) delete conn.pembayaran[senderKey]
        }
      },
      15 * 60 * 1000,
    ),
  }

  global.db.data.bots.transaksi[refID] = {
    status: qris.transaction_status,
    time: Date.now(),
  }
}

handler.help = ["donasi"]
handler.tags = ["topup"]
handler.command = /^(donasi)$/i
handler.botUtama = true
handler.disabled = !global.features.midtrans
export default handler

function generateRefID() {
  return "ry-" + Math.random().toString(36).substr(2, 9)
}

function formattedDate(ms) {
  return moment(ms).tz(process.env.TIMEZONE).format("YYYY-MM-DD HH:mm")
}
