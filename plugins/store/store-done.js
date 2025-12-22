import { checkUser } from "../../lib/checkUser.js"
import moment from "moment-timezone"

let handler = async (m, { conn }) => {
  if (!conn.prosesTransaksi) conn.prosesTransaksi = {}
  let target = m.mentionedJid[0] ? m.mentionedJid[0] : m.quoted ? m.quoted.sender : false
  if (!target) return m.reply("Tag User Yang Ingin Diselesaikan Transaksinya")
  const id = await checkUser(conn, target)
  if (!conn.prosesTransaksi[id]) return m.reply(`User ${await conn.tagUser(id)} Tidak Sedang Dalam Proses Transaksi`)

  const waktuMulai = moment(conn.prosesTransaksi[id].waktu).tz(process.env.TIMEZONE)
  const waktuSelesai = moment().tz(process.env.TIMEZONE)
  const durasi = moment.duration(waktuSelesai.diff(waktuMulai))

  const jam = Math.floor(durasi.asHours())
  const menit = durasi.minutes()
  const detik = durasi.seconds()

  let lamaWaktu = []
  if (jam > 0) lamaWaktu.push(`${jam} jam`)
  if (menit > 0) lamaWaktu.push(`${menit} menit`)
  if (detik > 0 || lamaWaktu.length === 0) lamaWaktu.push(`${detik} detik`)

  const caption = `*「 SELESAI TRANSAKSI 」*\n\nTransaksi Oleh : ${await conn.tagUser(conn.prosesTransaksi[id].by)}\nUser : ${await conn.tagUser(id)}\nWaktu Mulai : ${waktuMulai.format("HH:mm:ss")}\nWaktu Selesai : ${waktuSelesai.format("HH:mm:ss")}\n\nCatatan : ${conn.prosesTransaksi[id].catatan}\n\n_Transaksi Selesai, lama waktu : ${lamaWaktu.join(", ")}_`.trim()
  m.reply(caption)
  delete conn.prosesTransaksi[id]
}
handler.help = ["done"]
handler.tags = ["store"]
handler.command = /^(done|selesai)$/i
handler.group = true
handler.admin = true
export default handler
