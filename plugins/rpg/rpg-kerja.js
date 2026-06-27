import { msToDuration, toRupiah, scaleReward } from "../../lib/func.js"
import { getCooldown } from "../../lib/rpgCooldown.js"

let handler = async (m, { senderKey, conn, command, args, usedPrefix }) => {
  let type = (args[0] || "").toLowerCase()
  let user = global.db.data.users[senderKey]
  const cooldown = getCooldown(300000, user)
  let timePassed = new Date() - (user.lastkerja || 0)

  if (timePassed < cooldown) return m.reply(`Nafas dulu bos, kuli juga butuh ngudud.\nIstirahat 🕜 ${msToDuration(cooldown - timePassed)} lagi ya.`)

  let bonusUang = scaleReward(Math.floor(Math.random() * 100000) + 20000, user.level)
  let roleMultiplier = 1 + (user.roleBonus || 0) / 100
  bonusUang = Math.floor(bonusUang * roleMultiplier)

  let eventKondisi = Math.random()
  let modifierText = ""

  // 15% apes, 15% cuan ekstra
  let isApes = eventKondisi < 0.15
  let isCuan = eventKondisi > 0.85

  if (isApes) bonusUang = Math.floor(bonusUang * 0.2) // Diskon parah kalo sial
  if (isCuan) bonusUang = Math.floor(bonusUang * 2.5) // Naik 2.5x kalo hoki

  let resultMsg = ""

  if (/kerja/i.test(command)) {
    switch (type) {
      case "ojek":
        if (isApes) modifierText = "👮 *DITILANG!* Lo masuk jalur busway, kena denda polisi cuk! Bayaran disunat habis."
        else if (isCuan) modifierText = "🤑 *TIPS SULTAN!* Penumpang lo kebetulan artis, dikasih tips gede tanpa kembalian!"
        else modifierText = "🛵 Baru aja markir dapet notif Goride. Langsung cabut antar bos."
        resultMsg = `${modifierText}\n\nHasil Ngojek: *Rp ${toRupiah(bonusUang)}*`
        break
      case "pedagang":
        if (isApes) modifierText = "🍂 *SEPI PARAH!* Hujan seharian, sayuran pada busuk ga laku."
        else if (isCuan) modifierText = "🔥 *VIRAL!* Barang lu direview influenser tiktok, sejam langsung sold out omset meledak!"
        else modifierText = "🛒 Menggelar tiker lapak di pasar induk, jualan pelan tapi pasti dapet uang masuk."
        resultMsg = `${modifierText}\n\nHasil Dagang: *Rp ${toRupiah(bonusUang)}*`
        break
      case "dokter":
        if (isApes) modifierText = "🚑 *MALPRAKTEK!* Lo salah ngasih resep obat! Pasien kejang, lu kepotong duit damai buat nyabut laporan."
        else if (isCuan) modifierText = "❤️ *MUKJIZAT!* Sukses operasi tumor ganas anak bupati, amplop gaji dari pemerintah tebel abis!"
        else modifierText = "💉 Piket malam jaga UGD... Ada aja pasien tiap jam."
        resultMsg = `${modifierText}\n\nHasil Medis: *Rp ${toRupiah(bonusUang)}*`
        break
      case "petani":
        if (isApes) modifierText = "🐛 *HAMA WERENG!* Tanaman lu abis dimakan hama semalem, panen gagal total."
        else if (isCuan) modifierText = "🍉 *PANEN MASIF!* Cuaca idaman banget, padi sama buah numbuh mutan super gede, harga melonjak drastis!"
        else modifierText = "🌽 Mengayun cangkul seharian di sawah ditemani terik matahari."
        resultMsg = `${modifierText}\n\nHasil Pertanian: *Rp ${toRupiah(bonusUang)}*`
        break
      case "montir":
        if (isApes) modifierText = "⚙️ *BAUT DOLL!* Tangan licin, baut kunci patah di dalem mesin mobil klien. Kepotong ganti rugi bengkel!"
        else if (isCuan) modifierText = "🏎️ *MOBIL SPORT!* Nge-tune up lambo bos kartel, uang jasanya ga main-main sumpah."
        else modifierText = "🔧 Badan cemong oli ketidur di bawah kolong mobil benerin knalpot bocor."
        resultMsg = `${modifierText}\n\nHasil Bengkel: *Rp ${toRupiah(bonusUang)}*`
        break
      case "kuli":
        if (isApes) modifierText = "🧱 *KECELAKAAN KERJA!* Bata jatuh nimpa jempol kaki lu. Ongkos kerja hangus buat nebus minyak urut."
        else if (isCuan) modifierText = "🏗️ *LEMBUR KERAJAAN!* Ngerjain proyek cepat istana kepresidenan. Gaji per harinya sultan abis!"
        else modifierText = "🔨 Melahap semen, pasir dan bata jadi rutinitas demi sesuap nasi."
        resultMsg = `${modifierText}\n\nUpah Mingguan Kuli: *Rp ${toRupiah(bonusUang)}*`
        break
      default:
        return m.reply(`_*Pilih Profesi Yang Kamu Inginkan*_\n\n_• kuli_ \n_• montir_ \n_• petani_ \n_• dokter_ \n_• pedagang_ \n_• ojek_ \n\nContoh Penggunaan :\n${usedPrefix}kerja ojek`)
    }
  }

  user.money += bonusUang
  user.lastkerja = new Date() * 1
  m.reply(`${resultMsg}\n(+${user.roleBonus || 0}% Pangkat)`)
}
handler.help = ["kerja"]
handler.tags = ["rpg"]
handler.command = /^(kerja|work)$/i
handler.register = true
handler.group = true
handler.rpg = true
handler.energy = 5
export default handler
