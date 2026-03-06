import { checkUser } from "../../lib/checkUser.js"
import uploadFile from "../../lib/uploadFile.js"

let handler = async (m, { senderKey, conn, text, usedPrefix, command }) => {
  try {
    if (!text) return m.reply(`Masukan text! \n\nContoh: \n${usedPrefix + command} Halo`)
    await conn.loading(m, conn)

    const quotedKey = await checkUser(m, who)
    const pp = await conn.getProfileImage(quotedKey)
    const imageUrl = await uploadFile(pp)

    await conn.sendFile(
      m.chat,
      global.API("https://some-random-api.ml", "/canvas/youtube-comment", {
        avatar: imageUrl,
        comment: text,
        username: m.pushName,
      }),
      "yt-comment.png",
      "Here is your comment",
      m,
    )
  } catch (e) {
    throw e
  } finally {
    await conn.loading(m, conn, true)
  }
}

handler.help = ["ytcomment"]
handler.tags = ["internet"]
handler.command = /^(ytcomment)$/i
handler.limit = true

export default handler
