import moment from "moment-timezone"

const TIMEZONE = process.env.TIMEZONE

let handler = async (m, { conn, text, senderKey, usedPrefix, command }) => {
  const user = global.db.data.users[senderKey]
  if (!user) return conn.reply(m.chat, `User data tidak ditemukan!`, m)

  const pengingat = (user.pengingat || []).filter((r) => !r.sudahDikirim)

  if (pengingat.length === 0) {
    return conn.reply(m.chat, `Kamu belum memiliki pengingat.\n\nBuat dengan: ${usedPrefix}pengingat DD/MM/YYYY|pesan`, m)
  }

  const sorted = [...pengingat].sort((a, b) => a.tanggal - b.tanggal)

  if (!text) {
    if (sorted.length === 1) {
      // Langsung hapus jika hanya ada 1
      const target = sorted[0]
      user.pengingat = user.pengingat.filter((r) => r.id !== target.id)

      const tanggal = moment.tz(target.tanggal, TIMEZONE).format("DD/MM/YYYY HH:mm")
      return conn.reply(m.chat, `*✅ Pengingat berhasil dihapus!*\n\n*📝 Pesan :* ${target.pesan}\n*📅 Tanggal :* ${tanggal}`, m)
    }

    // Tampilkan textList untuk dipilih
    const list = sorted.map((r, i) => {
      const tanggal = moment.tz(r.tanggal, TIMEZONE).format("DD/MM/YYYY HH:mm")
      const sisa = r.tanggal - Date.now()
      const hariSisa = Math.ceil(sisa / 86400000)
      return [
        `${usedPrefix}${command} ${i + 1}`,
        (i + 1).toString(),
        `*📝 Pesan :* ${r.pesan}\n*📅 Tanggal :* ${tanggal}\n*⏳ Sisa :* ${hariSisa > 0 ? `${hariSisa} hari lagi` : "hari ini!"}`,
      ]
    })
    return await conn.textList(m.chat, `*Pilih pengingat yang ingin dihapus :*`, false, list, m)
  }

  // Cek apakah input "semua" / "all"
  if (/^(semua|all)$/i.test(text.trim())) {
    const count = sorted.length
    user.pengingat = []
    return conn.reply(m.chat, `*✅ Semua pengingat berhasil dihapus!*\n\nTotal ${count} pengingat telah dihapus.`, m)
  }

  // Parse nomor
  const num = parseInt(text.trim())

  if (isNaN(num) || num < 1 || num > sorted.length) {
    return conn.reply(m.chat, `Nomor tidak valid!\n\nPilih antara 1 - ${sorted.length}\nAtau ketik: ${usedPrefix}${command} semua`, m)
  }

  const target = sorted[num - 1]
  user.pengingat = user.pengingat.filter((r) => r.id !== target.id)

  const tanggal = moment.tz(target.tanggal, TIMEZONE).format("DD/MM/YYYY HH:mm")
  return conn.reply(m.chat, `*✅ Pengingat berhasil dihapus!*\n\n*📝 Pesan :* ${target.pesan}\n*📅 Tanggal :* ${tanggal}`, m)
}

handler.help = ["hapuspengingat"]
handler.tags = ["tools"]
handler.command = /^(hapuspengingat|deletepengingat|delpengingat|delreminder|hapusreminder|deletereminder)$/i

export default handler
