const handler = async (m, { conn, senderKey }) => {
  if (!conn.image2pdf) conn.image2pdf = {}
  const img2pdf = conn.image2pdf
  if (img2pdf[senderKey]) return conn.reply(m.chat, "Tunggu hingga proses sebelumnya selesai", m)
  conn.image2pdf[senderKey] = {
    image: [],
    timeOut: setTimeout(() => {
      m.reply("Waktu habis, menghapus...").then(() => delete img2pdf[senderKey])
    }, 5 * 60000),
  }
  await conn.reply(m.chat, `Silahkan kirim gambar yang ingin dijadikan pdf, ketik *done* jika selesai, timeout 5 menit / gambar`, m)
}
handler.help = ["img2pdf"]
handler.tags = ["tools"]
handler.command = /^((img|image)(2|to)pdf)$/i
handler.limit = true
handler.onlyprem = true
export default handler
