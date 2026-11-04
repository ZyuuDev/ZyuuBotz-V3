import { processQrisPayment, processDepositPayment } from "../../lib/transaksi.js"

let handler = async (m, { senderKey, conn, usedPrefix, command, text }) => {
  if (!text) {
    return m.reply(`Format salah!\n\n` + `Contoh: ${usedPrefix + command} code|number|harga|produk|payment`)
  }

  let [code, number, harga, produk, payment, cancel] = text.split("|")

  if (!code || !produk) {
    return m.reply("Code dan produk harus diisi!")
  }

  const targetNumber = (number || senderKey).split("@")[0]
  const panelDetails = global.db?.data?.bots?.panelOrders?.[senderKey] || null

  switch (payment) {
    case "qris":
      await processQrisPayment(m, conn, usedPrefix, command, code, targetNumber, harga, produk, cancel, senderKey, panelDetails)
      break

    case "deposit":
      await processDepositPayment(m, conn, usedPrefix, senderKey, code, targetNumber, harga, produk, panelDetails)
      break

    default:
      await conn.textList(
        m.chat,
        `Silahkan Pilih Metode Pembayaran Kamu!`,
        false,
        [
          [`${usedPrefix + command} ${code}|${number || ""}|${harga || ""}|${produk}|qris`, "1", "QRIS"],
          [`${usedPrefix + command} ${code}|${number || ""}|${harga || ""}|${produk}|deposit`, "2", "Deposit"],
        ],
        m,
      )
  }
}

handler.command = /^(pembayaran)$/i
handler.botUtama = true
export default handler
