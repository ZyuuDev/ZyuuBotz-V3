import moment from "moment-timezone"
import { msToTime, msToDuration } from "../../lib/func.js"

const TIMEZONE = process.env.TIMEZONE

let handler = async (m, { conn, text, usedPrefix, command, senderKey }) => {
  const args = (text || "").trim().split(/\s+/)
  const sub = (args[0] || "").toLowerCase()
  const sisaText = args.slice(1).join(" ")
  const prefix = usedPrefix + command

  const settings = global.db.data.settings[conn.user.jid]
  if (!settings) return conn.reply(m.chat, `Settings data tidak ditemukan!`, m)
  if (typeof settings.reminder !== "object" || settings.reminder === null) settings.reminder = {}
  if (!Array.isArray(settings.reminder[senderKey])) settings.reminder[senderKey] = []

  switch (sub) {
    case "set":
    case "add":
    case "buat": {
      const input = sisaText || ""
      if (!input) {
        return conn.reply(m.chat, `*📌 PENGINGAT / REMINDER*\n\n_Atur pengingat dan bot akan mengirim notifikasi private chat ke kamu pada waktu yang ditentukan._\n\n*Format :*\n${prefix} set DD/MM/YYYY|pesan\n${prefix} set DD/MM/YYYY HH:mm|pesan\n${prefix} set DD/MM/YYYY|pesan|hari_lebih_awal\n\n*Contoh :*\n${prefix} set 04/12/2025|hari ulang tahun\n${prefix} set 04/12/2025 20:00|hari ulang tahun ibu\n${prefix} set 04/12/2025|hari ulang tahun|1\n\n_Contoh terakhir akan mengirim pengingat 1 hari lebih awal + tepat waktu_`, m)
      }

      const parts = input.split("|").map((s) => s.trim())
      if (parts.length < 2) return conn.reply(m.chat, `Format salah!\n\nGunakan: ${prefix} set DD/MM/YYYY|pesan`, m)

      const [tanggalRaw, pesan, lebihAwalRaw] = parts
      if (!pesan) return conn.reply(m.chat, `Pesan pengingat tidak boleh kosong!\n\nGunakan: ${prefix} set DD/MM/YYYY|pesan`, m)

      let tanggalMoment
      let jam = "00:00"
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

      if (!tanggalMoment.isValid()) return conn.reply(m.chat, `Tanggal tidak valid! Pastikan format benar.\nContoh: 04/12/2025`, m)

      const now = moment.tz(TIMEZONE)
      if (tanggalMoment.isSameOrBefore(now)) return conn.reply(m.chat, `Tanggal harus di masa depan!\n\nSekarang: ${msToTime(Date.now())}`, m)

      let lebihAwal = 0
      if (lebihAwalRaw) {
        lebihAwal = parseInt(lebihAwalRaw)
        if (isNaN(lebihAwal) || lebihAwal < 0) return conn.reply(m.chat, `Nilai "hari lebih awal" harus angka positif!\nContoh: ${prefix} set 04/12/2025|ulang tahun|1`, m)
        if (lebihAwal > 30) return conn.reply(m.chat, `Maksimal pengingat lebih awal adalah 30 hari!`, m)

        const tanggalAwal = tanggalMoment.clone().subtract(lebihAwal, "days")
        if (tanggalAwal.isSameOrBefore(now)) return conn.reply(m.chat, `Tanggal pengingat awal (${msToTime(tanggalAwal.valueOf())}) sudah lewat!\n\nSilakan sesuaikan tanggal atau jumlah hari lebih awal.`, m)
      }

      if (settings.reminder[senderKey].length >= 20) return conn.reply(m.chat, `Kamu sudah mencapai batas maksimal 20 pengingat!\n\nHapus pengingat lama dengan: ${prefix} hapus`, m)

      const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
      settings.reminder[senderKey].push({ id, pesan, tanggal: tanggalMoment.valueOf(), jam, lebihAwal, sudahDikirimAwal: false, sudahDikirim: false, createdAt: Date.now() })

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

    case "list":
    case "daftar":
    case "cek": {
      const pengingat = (settings.reminder[senderKey] || []).filter((r) => !r.sudahDikirim)
      if (pengingat.length === 0) return conn.reply(m.chat, `Kamu belum memiliki pengingat.\n\nBuat dengan: ${prefix} set DD/MM/YYYY|pesan`, m)

      const sorted = [...pengingat].sort((a, b) => a.tanggal - b.tanggal)
      let txt = `*📌 DAFTAR PENGINGAT*\n\n*Total :* ${sorted.length} pengingat\n\n`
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
      txt += `_Hapus pengingat: ${prefix} hapus <nomor>_`
      return conn.reply(m.chat, txt, m)
    }

    case "hapus":
    case "del":
    case "delete": {
      const allReminders = settings.reminder[senderKey] || []
      const pengingat = allReminders.filter((r) => !r.sudahDikirim)
      if (pengingat.length === 0) return conn.reply(m.chat, `Kamu belum memiliki pengingat.\n\nBuat dengan: ${prefix} set DD/MM/YYYY|pesan`, m)

      const sorted = [...pengingat].sort((a, b) => a.tanggal - b.tanggal)
      const delArg = sisaText.trim()

      if (!delArg) {
        if (sorted.length === 1) {
          const target = sorted[0]
          settings.reminder[senderKey] = allReminders.filter((r) => r.id !== target.id)
          return conn.reply(m.chat, `*✅ Pengingat berhasil dihapus!*\n\n*📝 Pesan :* ${target.pesan}\n*📅 Tanggal :* ${msToTime(target.tanggal)}`, m)
        }
        const list = sorted.map((r, i) => {
          const sisa = r.tanggal - Date.now()
          const hariSisa = Math.ceil(sisa / 86400000)
          return [`${prefix} hapus ${i + 1}`, (i + 1).toString(), `*📝 Pesan :* ${r.pesan}\n*📅 Tanggal :* ${msToTime(r.tanggal)}\n*⏳ Sisa :* ${hariSisa > 0 ? `${hariSisa} hari lagi` : "hari ini!"}`]
        })
        return await conn.textList(m.chat, `*Pilih pengingat yang ingin dihapus :*`, false, list, m)
      }

      if (/^(semua|all)$/i.test(delArg)) {
        const count = sorted.length
        settings.reminder[senderKey] = []
        return conn.reply(m.chat, `*✅ Semua pengingat berhasil dihapus!*\n\nTotal ${count} pengingat telah dihapus.`, m)
      }

      const num = parseInt(delArg)
      if (isNaN(num) || num < 1 || num > sorted.length) return conn.reply(m.chat, `Nomor tidak valid!\n\nPilih antara 1 - ${sorted.length}\nAtau ketik: ${prefix} hapus semua`, m)

      const target = sorted[num - 1]
      settings.reminder[senderKey] = allReminders.filter((r) => r.id !== target.id)
      return conn.reply(m.chat, `*✅ Pengingat berhasil dihapus!*\n\n*📝 Pesan :* ${target.pesan}\n*📅 Tanggal :* ${msToTime(target.tanggal)}`, m)
    }

    default: {
      const capt = `*📌 PENGINGAT / REMINDER*

_Atur pengingat dan bot akan mengirim notifikasi private chat ke kamu pada waktu yang ditentukan._

*Subcommand :*
> *${prefix} set DD/MM/YYYY|pesan* — Buat pengingat
> *${prefix} list* — Lihat daftar pengingat
> *${prefix} hapus <nomor>* — Hapus pengingat

*Contoh :*
${prefix} set 04/12/2025|hari ulang tahun
${prefix} set 04/12/2025 20:00|hari ulang tahun ibu
${prefix} set 04/12/2025|hari ulang tahun|1`
      return conn.reply(m.chat, capt, m)
    }
  }
}

handler.help = ["pengingat"]
handler.tags = ["tools"]
handler.command = /^(pengingat|reminder)$/i

export default handler
