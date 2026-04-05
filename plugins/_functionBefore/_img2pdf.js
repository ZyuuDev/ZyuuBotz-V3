import uploadFile from "../../lib/uploadFile.js"
import { ephemeral, fetchData } from "../../lib/func.js"

export async function before(m, { conn, senderKey }) {
  if (!/lid|@s.whatsapp.net/.test(senderKey)) return
  if (!conn.image2pdf) conn.image2pdf = {}
  const img2pdf = conn.image2pdf
  if (img2pdf[senderKey]) {
    if (/done|udah|selesai/i.test(m.text)) {
      await conn.readAndComposing(m)
      if (!img2pdf[senderKey].image.length) {
        return m
          .reply("Tidak ada gambar yang dijadikan pdf, menghapus...")
          .then(() => clearTimeout(img2pdf[senderKey].timeOut))
          .then(() => delete img2pdf[senderKey])
      }
      const result = await fetchData(global.API("ryhar", "/tools/image-to-pdf"), { url: img2pdf[senderKey].image }, "POST")
      if (!result) {
        return m
          .reply("Gagal membuat PDF, silahkan coba lagi.")
          .then(() => clearTimeout(img2pdf[senderKey].timeOut))
          .then(() => delete img2pdf[senderKey])
      }
      const resultBuffer = result instanceof ArrayBuffer ? Buffer.from(result) : result
      return await conn
        .sendMessage(m.chat, { document: resultBuffer, fileName: "image2pdf.pdf", mimetype: "application/pdf" }, { quoted: m, ephemeralExpiration: ephemeral(conn, m) })
        .then(() => clearTimeout(img2pdf[senderKey].timeOut))
        .then(() => delete img2pdf[senderKey])
    }
    const mime = (m.msg || m).mimetype || ""
    if (!mime) return m.reply(`Silahkan kirim gambar yang ingin dijadikan pdf, ketik *done* jika selesai.`)
    if (!/image\/(jpe?g|png)/i.test(mime)) return m.reply("Hanya Support Image!")
    const imageBuffer = await m.download()
    const imageUrl = await uploadFile(imageBuffer)
    clearTimeout(img2pdf[senderKey].timeOut)
    img2pdf[senderKey].timeOut = setTimeout(() => {
      m.reply("Waktu habis, menghapus...").then(() => delete img2pdf[senderKey])
    }, 5 * 60000)
    img2pdf[senderKey].image.push(imageUrl)
    await conn.sendReact(m.chat, "👍", m.key)
  }
}
