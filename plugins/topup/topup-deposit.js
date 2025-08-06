import { createQris } from "../../lib/midtrans.js"
import moment from 'moment-timezone'

let handler = async (m, { senderKey, conn, command, usedPrefix, text }) => {
    conn.pembayaran = conn.pembayaran || {}
    
    if (!process.env.MIDTRANS_SERVER_KEY) {
        return m.reply('Silahkan isi MIDTRANS_SERVER_KEY di file .env terlebih dahulu!')
    }

    if (!process.env.MIDTRANS_CLIENT_KEY) {
        return m.reply('Silahkan isi MIDTRANS_CLIENT_KEY di file .env terlebih dahulu!')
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
    let harga = parseInt(text)

    let qris = await createQris(harga, refID)

    console.log(qris)

    if (qris.status_code !== '201') {
        return m.reply(`Gagal membuat QRIS: ${qris.status_message}`)
    }
    
    let qrisBuffer = qris.actions[0].url

    let caption = `
*TRANSAKSI TELAH DIBUAT*

Nominal : Rp ${toRupiah(harga)}
Type : Deposit
Dibuat : ${qris.transaction_time}
Expired : ${qris.expiry_time}

_Silahkan Scan QRIS di atas dengan nominal *Rp.${toRupiah(harga)}* yang telah ditentukan! Jika sudah transaksi akan otomatis selesai_

_*Note :* Tidak boleh melebihi atau kurang dari nominal tersebut, karena transaksi dicek oleh BOT!_
`.trim()

    const sent = await conn.textOptions(m.chat, caption, qrisBuffer, [[`${usedPrefix + command} cancel`, "Cancel"]], m)

    conn.pembayaran[senderKey] = { 
        status: qris.transaction_status,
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
        }, 15 * 60 * 1000)
    }
}

handler.help = ["deposit"]
handler.tags = ["topup"]
handler.command = /^(deposit)$/i
export default handler

function toRupiah(number) {
    return new Intl.NumberFormat('id-ID').format(number)
}

function generateRefID() {
    return 'ry-' + Math.random().toString(36).substr(2, 9)
}

function formattedDate(ms) {
    return moment(ms).tz('Asia/Jakarta').format('YYYY-MM-DD HH:mm');
}