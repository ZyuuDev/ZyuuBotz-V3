import { toRupiah } from "../../lib/func.js"

export const hargaPasar = {
  // Laut
  kepiting: 7000,
  lobster: 7000,
  udang: 7000,
  cumi: 7000,
  gurita: 7000,
  buntal: 7000,
  dory: 7000,
  orca: 7000,
  lumba: 7000,
  paus: 7000,
  ikan: 7000,
  hiu: 7000,
  hiuputih: 500000,
  megalodon: 2500000,
  kraken: 10000000,
  // Darat
  banteng: 9000,
  harimau: 9000,
  gajah: 9000,
  kambing: 9000,
  panda: 9000,
  buaya: 9000,
  kerbau: 9000,
  sapi: 9000,
  monyet: 9000,
  babihutan: 9000,
  babi: 9000,
  ayam: 9000,
  singaputih: 500000,
  dinosaurus: 2500000,
  naga: 10000000,
  // Rongsokan
  botol: 100,
  kardus: 100,
  kaleng: 100,
  gelas: 100,
  plastik: 100,
}

let handler = async (m, { senderKey, conn, command, args }) => {
  const user = global.db.data.users[senderKey]
  let tipe = (args[0] || "").toLowerCase()
  let commandType = (args[0] || "").toLowerCase()
  let barang = (args[1] || "").toLowerCase()

  if (/^jual$/i.test(command)) {
    commandType = "jual"
    barang = tipe
  }

  if (commandType === "jual") {
    let qtyStr = ""
    if (/^jual$/i.test(command)) {
      qtyStr = args[1]
    } else {
      qtyStr = args[2] ? args[2] : args[1] // fallback if user did `pasar jual 10 ayam` vs `pasar jual ayam 10`
      // Actually usually it's `pasar jual ayam 10` so args[0]="jual", args[1]="ayam", args[2]="10"
    }

    let qty = parseInt(qtyStr)
    if (isNaN(qty) || qty < 1) qty = 1

    if (!hargaPasar[barang]) {
      return m.reply("Barang yang kamu maksud tidak ada dalam list pasar / tidak valid.")
    }

    if (user[barang] >= qty) {
      let totalHarga = hargaPasar[barang] * qty
      user.money += totalHarga
      user[barang] -= qty
      return conn.reply(m.chat, `Sukses Menjual *${qty} ${barang.toUpperCase()}* dengan ke pasar seharga *${toRupiah(totalHarga)} Money* 🤑`, m)
    } else {
      return conn.reply(m.chat, `Stok *${barang.toUpperCase()}* di inventory (tas karungmu) tidak cukup!`, m)
    }
  }

  const Kchat = `╍╌╌╍╌╌╍╌╌╍╌╌┅═━––––––๑
*🛒 HEWAN LAUT | 💲 HARGA JUAL*
═┅═━––––––━––––––๑
🦀 Kepiting: ${toRupiah(hargaPasar.kepiting)}
🦞 Lobster: ${toRupiah(hargaPasar.lobster)}
🦐 Udang: ${toRupiah(hargaPasar.udang)}
🦑 Cumi: ${toRupiah(hargaPasar.cumi)}
🐙 Gurita: ${toRupiah(hargaPasar.gurita)}
🐡 Buntal: ${toRupiah(hargaPasar.buntal)}
🐠 Dory: ${toRupiah(hargaPasar.dory)}
🐳 Orca: ${toRupiah(hargaPasar.orca)}
🐬 Lumba: ${toRupiah(hargaPasar.lumba)}
🐋 Paus: ${toRupiah(hargaPasar.paus)}
🦈 Hiu: ${toRupiah(hargaPasar.hiu)}
🌟 Hiu Putih: ${toRupiah(hargaPasar.hiuputih)}
✨ Megalodon: ${toRupiah(hargaPasar.megalodon)}
😱 KRAKEN: ${toRupiah(hargaPasar.kraken)}
╍╌╌╍╌╌╍╌╌╍╌╌┅═━––––––๑
*🛒 HEWAN DARAT | 💲 HARGA JUAL*
═┅═━––––––━––––––๑
🐃 Banteng: ${toRupiah(hargaPasar.banteng)}
🐅 Harimau: ${toRupiah(hargaPasar.harimau)}
🐘 Gajah: ${toRupiah(hargaPasar.gajah)}
🐐 Kambing: ${toRupiah(hargaPasar.kambing)}
🐼 Panda: ${toRupiah(hargaPasar.panda)}
🐊 Buaya: ${toRupiah(hargaPasar.buaya)}
🐃 Kerbau: ${toRupiah(hargaPasar.kerbau)}
🐂 Sapi: ${toRupiah(hargaPasar.sapi)}
🐒 Monyet: ${toRupiah(hargaPasar.monyet)}
🐗 Babi Hutan: ${toRupiah(hargaPasar.babihutan)}
🐖 Babi: ${toRupiah(hargaPasar.babi)}
🐔 Ayam: ${toRupiah(hargaPasar.ayam)}
🌟 Singa Putih: ${toRupiah(hargaPasar.singaputih)}
✨ Dinosaurus: ${toRupiah(hargaPasar.dinosaurus)}
😱 NAGA: ${toRupiah(hargaPasar.naga)}
╍╌╌╍╌╌╍╌╌╍╌╌┅═━––––––๑
📌 *Contoh Penggunaan:*
#pasar jual ayam 10
#jual kraken 1`.trim()

  return m.reply(Kchat)
}

handler.help = ["pasar"]
handler.tags = ["rpg"]
handler.command = /^(pasar|jual)$/i
handler.register = true
handler.group = true
handler.rpg = true
export default handler
