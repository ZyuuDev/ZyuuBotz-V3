import createPayment from "../../lib/createPayment.js"
import moment from "moment-timezone"

let handler = async (m, { senderKey, conn, command, usedPrefix, text }) => {
  conn.pembayaran = conn.pembayaran || {}

  if (!process.env.ORDERKUOTA_USERNAME || !process.env.ORDERKUOTA_PASSWORD || !process.env.ORDERKUOTA_TOKEN) {
    return m.reply("Fitur ini tidak dapat digunakan karena OrderKuota belum diatur")
  }

  if (/cancel/i.test(text)) {
    if (typeof conn.pembayaran[senderKey] === "undefined") return m.reply("Kamu Tidak Mempunyai Transaksi Yang Berjalan!")
    await m.reply("Berhasil Menghapus Transaksi!")
    await conn.sendMessage(m.chat, { delete: conn.pembayaran[senderKey].key })
    clearTimeout(conn.pembayaran[senderKey].expired)
    delete conn.pembayaran[senderKey]
    return
  } else if (isNaN(text)) {
    return m.reply(`Masukkan Nominal! \n\nContoh: \n${usedPrefix + command} 1000`)
  }

  if (!text) return m.reply(`Masukkan Nominal! \n\nContoh: \n${usedPrefix + command} 1000`)
  if (senderKey in conn.pembayaran) return m.reply("Kamu masih memiliki transaksi yang belum selesai!")
  if (text < 1000) return m.reply("Minimal 1000")
  if (text > 10000000) return m.reply("Maximal 10.000.000")

  let refID = generateRefID()
  let harga = parseInt(text) + getRandomNumber()

  let qris = await createPayment(harga, process.env.ORDERKUOTA_QRIS_STRING)

  let caption = `
*TRANSAKSI TELAH DIBUAT*

Nominal : Rp ${toRupiah(harga)}
Type : Deposit
Dibuat : ${formattedDate(Date.now())}
Expired : 5 Menit

_Silahkan Scan QRIS di atas dengan nominal *Rp.${toRupiah(harga)}* yang telah ditentukan! Jika sudah transaksi akan otomatis selesai_

_*Note :* Tidak boleh melebihi atau kurang dari nominal tersebut, karena transaksi dicek oleh BOT!_
`.trim()

  const sent = await conn.textOptions(m.chat, caption, qris.qrCode, [[`${usedPrefix + command} cancel`, "Cancel"]], m)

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
      await m.reply("Transaksi telah Expired!")
      await conn.sendMessage(m.chat, { delete: sent.key })
      delete conn.pembayaran[senderKey]
    }, 5 * 60 * 1000),
  }
}

handler.help = ["deposit"]
handler.tags = ["topup"]
handler.command = /^(deposit)$/i
export default handler

function toRupiah(number) {
  return new Intl.NumberFormat("id-ID").format(number)
}

function generateRefID() {
  return "ry-" + Math.random().toString(36).substr(2, 9)
}

function formattedDate(ms) {
  return moment(ms).tz("Asia/Jakarta").format("YYYY-MM-DD HH:mm")
}

function getRandomNumber() {
  return Math.floor(Math.random() * 100) + 1
}
