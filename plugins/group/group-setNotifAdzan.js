import { jadwalSholat } from "../../lib/scrape.js"

let handler = async (m, { usedPrefix, command, text }) => {
  let chat = global.db.data.chats[m.chat]

  if (!chat.notifAdzan) return m.reply(`Silahkan hidupkan dulu notif adzan dengan command *${usedPrefix}enable notifadzan*`)

  if (!text) return m.reply(`Masukan Nama Kota! \n\nContoh: \n${usedPrefix + command} palembang`)

  const res = await jadwalSholat(text)

  if (res.data.length < 1) return m.reply("Kota Tidak Ditemukan")

  await m.reply(`Berhasil Mengubah Kota Adzan menjadi ${res.data[0].lokasi}`)

  chat.notifSholat.kota = res.data[0].lokasi
  chat.notifSholat.tanggal = ""
}
handler.help = ["setnotifadzan"]
handler.tags = ["group"]
handler.command = /^(setnotifadzan(-kota)?)$/i
handler.group = true
handler.admin = true
export default handler
