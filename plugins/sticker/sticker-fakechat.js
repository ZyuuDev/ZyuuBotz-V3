import uploadFile from "../../lib/uploadFile.js"
import { sticker } from "../../lib/sticker.js"
import { fetchData } from "../../lib/func.js"

const handler = async (m, { conn, text, usedPrefix, command, senderKey }) => {
  try {
    const q = m.quoted ? m.quoted : m
    const txt = text ? text : typeof q.text == "string" ? q.text : ""
    if (!txt) return m.reply(`Masukan text \n\nContoh: \n${usedPrefix + command} halo`)
    await conn.loading(m, conn)
    const avatar = await conn.getProfileImage(q.sender)
    const avatarBuffer = await conn.getFile(avatar).then((res) => res.data)
    const avatarUrl = await uploadFile(avatarBuffer)
    const name = await conn.getName(senderKey)
    let payload
    if (m.quoted && m.quoted.text) {
      const replyName = await conn.getName(m.quoted.sender)
      payload = {
        text: m.quoted.text,
        author: name,
        avatar: avatarUrl,
        replyName,
        replyText: m.quoted.text,
      }
    } else {
      payload = {
        text: m.quoted.text,
        author: name,
        avatar: avatarUrl,
      }
    }

    const response = await fetchData(global.API("ryhar", "/maker/fakechat", payload, "apikey"))
    const result = await sticker(response, false, global.config.stickpack, global.config.stickauth)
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
