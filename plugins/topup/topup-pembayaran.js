import { createQris } from "../../lib/midtrans.js"
import { getProduk } from "../../lib/digiflazz.js"
import { Mutex } from "async-mutex"
import { generateRefID, formattedDate, processPanelPurchase, processDigitalOrder, processLimitPurchase, processPanelPPJ, processPremiumPPJ, processSewaPPJ, processPremiumPurchase, processDonationOrDeposit } from "../../lib/autoScedule.js"
import { isNumber, toRupiah } from "../../lib/func.js"

const TRANSACTION_TIMEOUT = 15 * 60 * 1000

const PRODUCT_TYPES = {
  PANEL: /panel/i,
  LIMIT: /limitjb/i,
  PANELPPJ: /panelppj/i,
  PREMIUMPPJ: /premiumppj/i,
  SEWAPPJ: /sewappj/i,
  PREMIUM: /prem/i,
  DONATION: /donasi/i,
  DEPOSIT: /deposit/i,
}

const transactionMutex = new Mutex()

async function processQrisPayment(m, conn, usedPrefix, command, code, number, harga, produk, cancel, senderKey) {
  if (!conn.pembayaran) conn.pembayaran = {}

  if (cancel) {
    if (typeof conn.pembayaran[senderKey] === "undefined") {
      return m.reply("Kamu Tidak Mempunyai Transaksi Yang Berjalan!")
    }

    await m.reply("Berhasil Menghapus Transaksi!")
    await conn.sendMessage(m.chat, { delete: conn.pembayaran[senderKey].key })
    clearTimeout(conn.pembayaran[senderKey].expired)
    delete conn.pembayaran[senderKey]
    return
  }

  if (typeof conn.pembayaran[senderKey] !== "undefined") {
    return m.reply("Kamu Masih Mempunyai Transaksi Yang Berjalan!")
  }

  try {
    let item = null
    let finalHarga = 0

    if (!PRODUCT_TYPES.PREMIUM.test(code) && !PRODUCT_TYPES.SEWAPPJ.test(code) && !PRODUCT_TYPES.LIMIT.test(code) && !PRODUCT_TYPES.PANEL.test(code)) {
      item = await getProduk(code)

      if (!item || (!item.buyer_product_status && !item.seller_product_status)) {
        return m.reply("Status item ini Tidak Ready!")
      }

      finalHarga = Number(item.price)
    } else {
      finalHarga = Number(harga)
    }

    if (!isNumber(finalHarga) || finalHarga <= 0) {
      return m.reply("Harga tidak valid!")
    }

    const refID = generateRefID()
    const qris = await createQris(finalHarga, refID)

    if (!qris || !qris.actions || !qris.actions[0]) {
      return m.reply("Gagal membuat QRIS, silakan coba lagi!")
    }

    const caption = ["*TRANSAKSI TELAH DIBUAT*", "", `Produk : ${produk}`, `Harga : Rp ${toRupiah(finalHarga)}`, `Dibuat : ${formattedDate(Date.now())}`, `Expired : 15 Menit`, "", `_Silahkan Scan QRIS di atas dengan nominal *Rp.${toRupiah(finalHarga)}* yang telah ditentukan! Jika sudah, transaksi akan otomatis selesai._`, "", `_*Note :* Tidak boleh melebihi atau kurang dari nominal tersebut, karena transaksi dicek oleh BOT!_`].join("\n").trim()

    const sent = await conn.textOptions(m.chat, caption, qris.actions[0].url, [[`${usedPrefix + command} ${code}|${number || ""}|${finalHarga}|${produk}|qris|cancel`, "Cancel"]], m)

    conn.pembayaran[senderKey] = {
      key: sent.key,
      chat: m.chat,
      type: "qris",
      refID,
      code,
      produk,
      harga: finalHarga,
      number: number || senderKey.split("@")[0],
      time: Date.now(),
      expired: setTimeout(async () => {
        try {
          await m.reply("Transaksi telah Expired!")
          await conn.sendMessage(m.chat, { delete: sent.key })
          delete conn.pembayaran[senderKey]
        } catch (error) {
          console.error("Error handling expired transaction:", error)
        }
      }, TRANSACTION_TIMEOUT),
    }

    if (!global.db.data.bots.transaksi) throw new Error("transaksi not found")

    global.db.data.bots.transaksi[refID] = {
      status: qris.transaction_status,
    }
  } catch (error) {
    console.error("Error processing QRIS payment:", error)
    await m.reply("Terjadi kesalahan saat membuat transaksi. Silakan coba lagi!")
  }
}

async function processDepositPayment(m, conn, usedPrefix, senderKey, code, number, harga, produk) {
  const release = await transactionMutex.acquire()

  try {
    const user = global.db.data.users[senderKey]
    if (!user) {
      return m.reply("User data tidak ditemukan!")
    }

    const refID = generateRefID()
    let item = null
    let finalHarga = 0

    if (!PRODUCT_TYPES.PREMIUM.test(code) && !PRODUCT_TYPES.SEWAPPJ.test(code) && !PRODUCT_TYPES.LIMIT.test(code) && !PRODUCT_TYPES.PANEL.test(code)) {
      item = await getProduk(code)

      if (!item || (!item.buyer_product_status && !item.seller_product_status)) {
        return m.reply("Status item ini Tidak Ready!")
      }

      finalHarga = Number(item.price)
    } else {
      finalHarga = Number(harga)
    }

    if (!isNumber(finalHarga) || finalHarga <= 0) {
      return m.reply("Harga tidak valid!")
    }

    if (!isNumber(user.deposit) || user.deposit < finalHarga) {
      return m.reply(`Saldo Deposit kamu tidak mencukupi untuk membeli ini!\n` + `Saldo: Rp ${toRupiah(user.deposit || 0)}\n` + `Harga: Rp ${toRupiah(finalHarga)}\n\n` + `Silahkan deposit dahulu menggunakan command *${usedPrefix}deposit*`)
    }

    const name = user.registered ? user.name : m.name

    if (PRODUCT_TYPES.DEPOSIT.test(code)) {
      return m.reply("Kamu tidak bisa membeli saldo deposit menggunakan saldo deposit!")
    }

    user.deposit -= finalHarga

    try {
      if (PRODUCT_TYPES.PANELPPJ.test(code)) {
        await processPanelPPJ(conn, senderKey, name, m.chat, code, refID, produk, finalHarga, number, null, null)
      } else if (PRODUCT_TYPES.PREMIUMPPJ.test(code)) {
        await processPremiumPPJ(conn, senderKey, name, m.chat, code, refID, produk, finalHarga, number, null, null)
      } else if (PRODUCT_TYPES.PANEL.test(code)) {
        await processPanelPurchase(conn, senderKey, name, m.chat, code, number, refID, produk, finalHarga, null, null)
      } else if (PRODUCT_TYPES.LIMIT.test(code)) {
        await processLimitPurchase(conn, senderKey, name, m.chat, code, refID, produk, finalHarga, null, null)
      } else if (PRODUCT_TYPES.SEWAPPJ.test(code)) {
        await processSewaPPJ(conn, senderKey, name, m.chat, code, refID, produk, finalHarga, number, null, null)
      } else if (PRODUCT_TYPES.PREMIUM.test(code)) {
        await processPremiumPurchase(conn, senderKey, name, m.chat, code, refID, produk, finalHarga, null, null, null)
      } else if (PRODUCT_TYPES.DONATION.test(code)) {
        const type = "donasi"
        await processDonationOrDeposit(conn, senderKey, name, m.chat, type, refID, finalHarga, null, null, null)
      } else if (item) {
        await processDigitalOrder(conn, senderKey, name, m.chat, code, refID, produk, finalHarga, number, null, null)
      } else {
        user.deposit += finalHarga
        return m.reply("Jenis transaksi tidak dikenali!")
      }
    } catch (err) {
      console.error("Error executing autoScedule function:", err)
    }
  } catch (error) {
    console.error("Error processing deposit payment:", error)
    await m.reply("Terjadi kesalahan saat memproses transaksi. Silakan coba lagi!")
  } finally {
    release()
  }
}

let handler = async (m, { senderKey, conn, usedPrefix, command, text }) => {
  if (!text) {
    return m.reply(`Format salah!\n\n` + `Contoh: ${usedPrefix + command} code|number|harga|produk|payment`)
  }

  let [code, number, harga, produk, payment, cancel] = text.split("|")

  if (!code || !produk) {
    return m.reply("Code dan produk harus diisi!")
  }

  switch (payment) {
    case "qris":
      await processQrisPayment(m, conn, usedPrefix, command, code, number.split("@")[0], harga, produk, cancel, senderKey)
      break

    case "deposit":
      await processDepositPayment(m, conn, usedPrefix, senderKey, code, number.split("@")[0], harga, produk)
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

handler.command = /(pembayaran)/i
handler.botUtama = true
export default handler
