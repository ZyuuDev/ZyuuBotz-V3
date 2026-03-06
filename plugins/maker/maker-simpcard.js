import { checkUser } from "../../lib/checkUser.js"
import uploadFile from "../../lib/uploadFile.js"

let handler = async (m, { senderKey, conn }) => {
  try {
    await conn.loading(m, conn)
    let who = m.quoted ? m.quoted.sender : m.mentionedJid && m.mentionedJid[0] ? m.mentionedJid[0] : m.fromMe ? conn.user.jid : senderKey

    const quotedKey = await checkUser(m, who)
    const pp = await conn.getProfileImage(quotedKey)
    const imageUrl = await uploadFile(pp)

    await conn.sendFile(
      m.chat,
      global.API("https://some-random-api.com", "/canvas/simpcard", {
        avatar: imageUrl,
      }),
      "simpcard.png",
      "simp",
      m,
    )
  } catch (e) {
    throw e
  } finally {
    await conn.loading(m, conn, true)
  }
}

handler.help = ["simpcard"]
handler.tags = ["maker"]
handler.limit = true

handler.command = /^(simpcard)$/i

export default handler
