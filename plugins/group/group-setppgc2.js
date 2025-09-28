//by Xynoz Official -
// No Enc? Chat Wa!

import { createRequire } from "module"
const require = createRequire(import.meta.url)

const jimp_1 = require("jimp")

let handler = async (m, { conn, command, usedPrefix, senderKey }) => {
  let q = m.quoted ? m.quoted : m
  let mime = (q.msg || q).mimetype || q.mediaType || ""
  if (/image/g.test(mime) && !/webp/g.test(mime)) {
    try {
      let media = await q.download()
      let { img } = await pepe(media)
      await conn.query({
        tag: "iq",
        attrs: {
          to: m.chat,
          type: "set",
          xmlns: "w:profile:picture",
        },
        content: [
          {
            tag: "picture",
            attrs: { type: "image" },
            content: img,
          },
        ],
      })
      m.reply(`Admin @${(senderKey || "").replace(/@s\.whatsapp\.net/g, "")} telah mengganti Icon Group!`, null, { mentions: [senderKey] })
    } catch (e) {
      console.log(e)
      m.reply(`Terjadi kesalahan, coba lagi nanti.`)
    }
  } else {
    m.reply(`Kirim gambar dengan caption *${usedPrefix + command}* atau tag gambar yang sudah dikirim`)
  }
}

handler.menugroup = ["setppgc2"]
handler.tagsgroup = ["group"]
handler.command = /^(set((gro?up|gc)pp(2|panjang)|pp(gro?up|gc)(2|panjang)))$/i

handler.admin = true
handler.botAdmin = true
handler.group = true

export default handler

async function pepe(media) {
  const jimp = await jimp_1.read(media)
  const min = Jimp.getWidth()
  const max = Jimp.getHeight()
  const cropped = Jimp.crop(0, 0, min, max)
  return {
    img: await cropped.scaleToFit(720, 720).getBufferAsync(jimp_1.MIME_JPEG),
    preview: await cropped.normalize().getBufferAsync(jimp_1.MIME_JPEG),
  }
}
