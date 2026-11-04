import { createQris, cancelTransaction } from "../../lib/midtrans.js"
import moment from "moment-timezone"
import { toRupiah } from "../../lib/func.js"

let handler = async (m, { senderKey, conn, command, usedPrefix, text }) => {
  conn.pembayaran = conn.pembayaran || {}

  if (!process.env.MIDTRANS_SERVER_KEY || !process.env.MIDTRANS_CLIENT_KEY) {
    return m.reply("Fitur ini tidak dapat digunakan karena Midtrans belum diatur")
  }

  if (/cancel/i.test(text)) {
    if (typeof conn.pembayaran[senderKey] === "undefined") return m.reply("Kamu tidak memiliki transaksi yang sedang berjalan.")
    const activeRefID = conn.pembayaran[senderKey].refID
    await cancelTransaction(activeRefID)
    if (global.db.data.bots.transaksi?.[activeRefID]) {
      global.db.data.bots.transaksi[activeRefID].status = "cancel"
    }
    await m.reply("Transaksi berhasil dibatalkan.")
    await conn.sendMessage(m.chat, { delete: conn.pembayaran[senderKey].key })
    clearTimeout(conn.pembayaran[senderKey].expired)
    delete conn.pembayaran[senderKey]
    return
  }

  if (isNaN(text)) {
    return m.reply(`Masukkan nominal deposit dalam angka.\n\nContoh: ${usedPrefix + command} 10000`)
  }

  if (!text) {
    return m.reply(`Masukkan nominal deposit yang ingin ditambahkan ke saldo kamu.\n\nMin: Rp 1.000\nMaks: Rp 10.000.000\n\nContoh: ${usedPrefix + command} 50000`)
  }

  if (senderKey in conn.pembayaran) {
    return m.reply(`Kamu masih memiliki transaksi yang belum selesai.\nKetik *${usedPrefix + command} cancel* untuk membatalkannya terlebih dahulu.`)
  }

  const harga = parseInt(text)
  if (harga < 1000) return m.reply("Minimal deposit adalah Rp 1.000.")
  if (harga > 10000000) return m.reply("Maksimal deposit adalah Rp 10.000.000.")

  const refID = generateRefID()
  const qris = await createQris(harga, refID)

  const caption = `*TRANSAKSI DEPOSIT DIBUAT*\n\nNominal : Rp ${toRupiah(harga)}\nJenis   : Deposit Saldo\nDibuat  : ${formattedDate(Date.now())}\nExpired : 15 menit\n\n_Scan QRIS di atas dengan nominal tepat *Rp ${toRupiah(harga)}*._\n_Transaksi akan otomatis dikonfirmasi setelah pembayaran berhasil._\n_Jangan lebih atau kurang dari nominal yang tertera._`

  const sent = await conn.textOptions(m.chat, caption, qris.actions[0].url, [[`${usedPrefix + command} cancel`, "Cancel"]], m)

  conn.pembayaran[senderKey] = {
    key: sent.key,
    chat: m.chat,
    type: "deposit",
    refID,
    code: "deposit",
    produk: "deposit",
    harga,
    number: senderKey.split("@")[0],
    time: Date.now(),
    expired: setTimeout(async () => {
      try {
        await cancelTransaction(refID)
        if (global.db.data.bots.transaksi?.[refID]) {
          global.db.data.bots.transaksi[refID].status = "expire"
        }
        await m.reply("Transaksi telah Expired!")
        await conn.sendMessage(m.chat, { delete: sent.key })
      } catch (err) {
        console.error("Error handling expired deposit transaction:", err)
      } finally {
        if (conn.pembayaran) delete conn.pembayaran[senderKey]
      }
    }, 15 * 60 * 1000),
  }

  if (!global.db.data.bots.transaksi) global.db.data.bots.transaksi = {}
  global.db.data.bots.transaksi[refID] = {
    refID,
    user: senderKey,
    chat: m.chat,
    type: "deposit",
    code: "deposit",
    produk: "deposit",
    harga,
    number: senderKey.split("@")[0],
    status: qris.transaction_status || "pending",
    time: Date.now(),
  }
}

handler.help = ["deposit"]
handler.tags = ["topup"]
handler.command = /^(deposit)$/i
handler.botUtama = true
handler.disabled = !global.features.midtrans
export default handler

function generateRefID() {
  return "ry-" + Math.random().toString(36).substr(2, 9)
}

function formattedDate(ms) {
  return moment(ms).tz(process.env.TIMEZONE).format("YYYY-MM-DD HH:mm")
}
