import uploadFile from "../../lib/uploadFile.js"
import { sticker } from "../../lib/sticker.js"

const handler = async (m, { conn, text, usedPrefix, command, senderKey }) => {
  try {
    if (!text) return m.reply(`Masukan text \n\nContoh: \n${usedPrefix + command} halo`)
    await conn.loading(m, conn)
    const avatar = await conn.getProfileImage(senderKey)
    const avatarBuffer = await conn.getFile(avatar).then((res) => res.data)
    const avatarUrl = await uploadFile(avatarBuffer)
    const name = await conn.getName(senderKey)
    let payload
    if (m.quoted && m.quoted.text) {
      const replyName = await conn.getName(m.quoted.sender)
      payload = {
        text,
        name,
        avatar: avatarUrl,
        replyName,
        replyText: m.quoted.text,
      }
    } else {
      payload = {
        text,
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
