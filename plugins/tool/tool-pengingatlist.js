import moment from "moment-timezone"

const TIMEZONE = process.env.TIMEZONE

let handler = async (m, { conn, senderKey, usedPrefix }) => {
  const user = global.db.data.users[senderKey]
  if (!user) return conn.reply(m.chat, `User data tidak ditemukan!`, m)

  const pengingat = (user.pengingat || []).filter((r) => !r.sudahDikirim)

  if (pengingat.length === 0) {
    return conn.reply(m.chat, `Kamu belum memiliki pengingat.\n\nBuat dengan: ${usedPrefix}pengingat DD/MM/YYYY|pesan`, m)
  }

  // Sort by tanggal ascending
  const sorted = [...pengingat].sort((a, b) => a.tanggal - b.tanggal)

  let txt = `*📌 DAFTAR PENGINGAT*\n\n`
  txt += `*Total :* ${sorted.length} pengingat\n\n`

  for (let i = 0; i < sorted.length; i++) {
    const r = sorted[i]
    const tanggal = moment.tz(r.tanggal, TIMEZONE).format("DD/MM/YYYY HH:mm")
    const sisa = r.tanggal - Date.now()
    const hariSisa = Math.ceil(sisa / 86400000)

    txt += `*${i + 1}. ${r.pesan}*\n`
    txt += `   📅 ${tanggal}\n`

    if (r.lebihAwal > 0) {
      const tanggalAwal = moment.tz(r.tanggal, TIMEZONE).subtract(r.lebihAwal, "days").format("DD/MM/YYYY HH:mm")
      txt += `   ⏰ Pengingat awal: ${tanggalAwal} (${r.lebihAwal} hari sebelum)\n`
      if (r.sudahDikirimAwal) txt += `   ✅ Pengingat awal sudah terkirim\n`
    }

    txt += `   ⏳ Sisa: ${hariSisa > 0 ? `${hariSisa} hari lagi` : "hari ini!"}\n`
    txt += `   🆔 ID: ${r.id}\n\n`
  }

  txt += `_Hapus pengingat: ${usedPrefix}hapuspengingat <nomor>_`

  return conn.reply(m.chat, txt, m)
}

handler.help = ["listpengingat"]
handler.tags = ["tools"]
handler.command = /^(listpengingat|listreminder|daftarpengingat|daftarreminder)$/i

export default handler
