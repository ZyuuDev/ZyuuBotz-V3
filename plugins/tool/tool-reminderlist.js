import { msToTime, msToDuration } from "../../lib/func.js"

let handler = async (m, { conn, senderKey, usedPrefix }) => {
  const settings = global.db.data.settings[conn.user.jid]
  if (!settings) return conn.reply(m.chat, `Settings data tidak ditemukan!`, m)

  const pengingat = (settings.reminder?.[senderKey] || []).filter((r) => !r.sudahDikirim)

  if (pengingat.length === 0) {
    return conn.reply(m.chat, `Kamu belum memiliki pengingat.\n\nBuat dengan: ${usedPrefix}pengingat DD/MM/YYYY|pesan`, m)
  }

  const sorted = [...pengingat].sort((a, b) => a.tanggal - b.tanggal)

  let txt = `*📌 DAFTAR PENGINGAT*\n\n`
  txt += `*Total :* ${sorted.length} pengingat\n\n`

  for (let i = 0; i < sorted.length; i++) {
    const r = sorted[i]
    const sisa = r.tanggal - Date.now()

    txt += `*${i + 1}. ${r.pesan}*\n`
    txt += `   📅 ${msToTime(r.tanggal)}\n`

    if (r.lebihAwal > 0) {
      const tanggalAwal = r.tanggal - r.lebihAwal * 86400000
      txt += `   ⏰ Pengingat awal: ${msToTime(tanggalAwal)} (${r.lebihAwal} hari sebelum)\n`
      if (r.sudahDikirimAwal) txt += `   ✅ Pengingat awal sudah terkirim\n`
    }

    txt += `   ⏳ Sisa: ${sisa > 0 ? msToDuration(sisa) : "hari ini!"}\n`
    txt += `   🆔 ID: ${r.id}\n\n`
  }

  txt += `_Hapus pengingat: ${usedPrefix}hapuspengingat <nomor>_`

  return conn.reply(m.chat, txt, m)
}

handler.help = ["listpengingat"]
handler.tags = ["tools"]
handler.command = /^(listpengingat|listreminder|daftarpengingat|daftarreminder)$/i

export default handler
