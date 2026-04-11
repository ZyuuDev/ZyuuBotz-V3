import uploadFile from "../../lib/uploadFile.js"
import { sticker } from "../../lib/sticker.js"
import { checkUser } from "../../lib/checkUser.js"
const handler = async (m, { conn, text, usedPrefix, command, senderKey }) => {
  try {
    if (!text) return m.reply(`Masukan text \n\nContoh: \n${usedPrefix + command} halo`)
    await conn.loading(m, conn)
    const txt = m.quoted && !text ? m.quoted.text : text
    const quotedSender = m.quoted ? await checkUser(conn, m.quoted.sender) : null
    const avatar = await conn.getProfileImage(quotedSender || senderKey)
    const avatarBuffer = await conn.getFile(avatar).then((res) => res.data)
    const avatarUrl = await uploadFile(avatarBuffer)
    const name = await conn.getName(quotedSender || senderKey)
    let payload
    if (text && m.quoted && m.quoted.text) {
      const replyName = await conn.getName(quotedSender)
      payload = {
        text,
        name,
        avatar: avatarUrl,
        replyName,
        replyText: m.quoted.text,
      }
    } else {
      payload = {
        txt,
        name,
        avatar: avatarUrl,
      }
    }

    const response = global.API("ryhar", "/maker/fakechat", payload, "apikey")
    const result = await sticker(false, response, global.config.stickpack, global.config.stickauth)
    await conn.sendFile(m.chat, result, "sticker.webp", "", m)
  } finally {
    await conn.loading(m, conn, true)
  }
}
handler.help = ["fakechat"]
handler.tags = ["sticker"]
handler.command = /^(fc|qc|fakechat)$/i
handler.limit = true
handler.onlyprem = true
export default handler
