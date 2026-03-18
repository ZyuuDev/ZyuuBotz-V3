import moment from "moment-timezone"
import { msToTime, msToDuration } from "../../lib/func.js"

const TIMEZONE = process.env.TIMEZONE

let handler = async (m, { conn, text, usedPrefix, command, senderKey }) => {
  if (!text || /^help$/i.test(text.trim())) {
    const caption = `
*📌 PENGINGAT / REMINDER*

_Atur pengingat dan bot akan mengirim notifikasi private chat ke kamu pada waktu yang ditentukan._

*Format :*
${usedPrefix}${command} DD/MM/YYYY|pesan
${usedPrefix}${command} DD/MM/YYYY HH:mm|pesan
${usedPrefix}${command} DD/MM/YYYY|pesan|hari_lebih_awal

*Contoh :*
${usedPrefix}${command} 04/12/2025|hari ulang tahun
${usedPrefix}${command} 04/12/2025 20:00|hari ulang tahun ibu
${usedPrefix}${command} 04/12/2025|hari ulang tahun|1

_Contoh terakhir akan mengirim pengingat 1 hari lebih awal + tepat waktu_

*Command Lainnya :*
> *${usedPrefix}listpengingat* — Lihat daftar pengingat
> *${usedPrefix}hapuspengingat* — Hapus pengingat
`.trim()
    return conn.reply(m.chat, caption, m)
  }

  const parts = text.split("|").map((s) => s.trim())

  if (parts.length < 2) {
    return conn.reply(m.chat, `Format salah!\n\nGunakan: ${usedPrefix}${command} DD/MM/YYYY|pesan\nAtau: ${usedPrefix}${command} help`, m)
  }

  const [tanggalRaw, pesan, lebihAwalRaw] = parts

  if (!pesan) {
    return conn.reply(m.chat, `Pesan pengingat tidak boleh kosong!\n\nGunakan: ${usedPrefix}${command} DD/MM/YYYY|pesan`, m)
  }

  // Parse tanggal dan jam
  let tanggalMoment
  let jam = "00:00"

  // Cek apakah ada jam (DD/MM/YYYY HH:mm)
  const withTime = tanggalRaw.match(/^(\d{1,2}\/\d{1,2}\/\d{4})\s+(\d{1,2}:\d{2})$/)
  const withoutTime = tanggalRaw.match(/^(\d{1,2}\/\d{1,2}\/\d{4})$/)

  if (withTime) {
    tanggalMoment = moment.tz(withTime[1] + " " + withTime[2], "DD/MM/YYYY HH:mm", TIMEZONE)
    jam = withTime[2]
  } else if (withoutTime) {
    tanggalMoment = moment.tz(withoutTime[1], "DD/MM/YYYY", TIMEZONE)
  } else {
    return conn.reply(m.chat, `Format tanggal salah!\n\nGunakan format: DD/MM/YYYY atau DD/MM/YYYY HH:mm\nContoh: 04/12/2025 atau 04/12/2025 20:00`, m)
  }

  if (!tanggalMoment.isValid()) {
    return conn.reply(m.chat, `Tanggal tidak valid! Pastikan format benar.\nContoh: 04/12/2025`, m)
  }

  const now = moment.tz(TIMEZONE)
  if (tanggalMoment.isSameOrBefore(now)) {
    return conn.reply(m.chat, `Tanggal harus di masa depan!\n\nSekarang: ${msToTime(Date.now())}`, m)
  }

  // Parse lebih awal
  let lebihAwal = 0
  if (lebihAwalRaw) {
    lebihAwal = parseInt(lebihAwalRaw)
    if (isNaN(lebihAwal) || lebihAwal < 0) {
      return conn.reply(m.chat, `Nilai "hari lebih awal" harus angka positif!\nContoh: ${usedPrefix}${command} 04/12/2025|ulang tahun|1`, m)
    }
    if (lebihAwal > 30) {
      return conn.reply(m.chat, `Maksimal pengingat lebih awal adalah 30 hari!`, m)
    }

    // Cek apakah tanggal lebih awal masih di masa depan
    const tanggalAwal = tanggalMoment.clone().subtract(lebihAwal, "days")
    if (tanggalAwal.isSameOrBefore(now)) {
      return conn.reply(m.chat, `Tanggal pengingat awal (${msToTime(tanggalAwal.valueOf())}) sudah lewat!\n\nSilakan sesuaikan tanggal atau jumlah hari lebih awal.`, m)
    }
  }

  // Simpan ke database
  const user = global.db.data.users[senderKey]
  if (!user) return conn.reply(m.chat, `User data tidak ditemukan!`, m)

  if (!Array.isArray(user.pengingat)) user.pengingat = []

  // Limit max 20 pengingat per user
  if (user.pengingat.length >= 20) {
    return conn.reply(m.chat, `Kamu sudah mencapai batas maksimal 20 pengingat!\n\nHapus pengingat lama dengan: ${usedPrefix}hapuspengingat`, m)
  }

  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6)

  const reminder = {
    id,
    pesan,
    tanggal: tanggalMoment.valueOf(),
    jam,
    lebihAwal,
    sudahDikirimAwal: false,
    sudahDikirim: false,
    createdAt: Date.now(),
  }

  user.pengingat.push(reminder)

  let caption = `*✅ Pengingat Berhasil Disimpan!*\n\n`
  caption += `*📝 Pesan :* ${pesan}\n`
  caption += `*📅 Tanggal :* ${msToTime(tanggalMoment.valueOf())}\n`
  caption += `*⏳ Sisa :* ${msToDuration(tanggalMoment.valueOf() - Date.now())}\n`

  if (lebihAwal > 0) {
    const tanggalAwal = tanggalMoment.clone().subtract(lebihAwal, "days")
    caption += `*⏰ Pengingat Awal :* ${msToTime(tanggalAwal.valueOf())} (${lebihAwal} hari sebelumnya)\n`
  }

  caption += `\n_Pengingat akan dikirim via private chat_`

  return conn.reply(m.chat, caption, m)
}

handler.help = ["pengingat"]
handler.tags = ["tools"]
handler.command = /^(pengingat|reminder|ingatkan)$/i

export default handler
