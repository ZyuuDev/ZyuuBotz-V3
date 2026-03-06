import { checkUser } from "../../lib/checkUser.js"
import uploadFile from "../../lib/uploadFile.js"

let handler = async (m, { senderKey, conn, args }) => {
  try {
    await conn.loading(m, conn)
    let text = args.slice(1).join(" ")
    let who = m.quoted ? m.quoted.sender : m.mentionedJid && m.mentionedJid[0] ? m.mentionedJid[0] : m.fromMe ? conn.user.jid : senderKey

    const quotedKey = await checkUser(m, who)
    const pp = await conn.getProfileImage(quotedKey)
    const imageUrl = await uploadFile(pp)

    await conn.sendFile(
      m.chat,
      API("https://some-random-api.com", "/canvas/its-so-stupid", {
        avatar: imageUrl,
        dog: text || "im+stupid",
      }),
      "error.png",
      `@${global.config.watermark}`,
      m,
    )
  } finally {
    await conn.loading(m, conn, true)
  }
}
handler.help = ["sostupid"]
handler.tags = ["maker"]
handler.command = /^(sostupid)$/i
handler.limit = true
export default handler
