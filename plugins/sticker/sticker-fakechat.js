import uploadFile from "../../lib/uploadFile.js"
import { sticker } from "../../lib/sticker.js"
import { checkUser } from "../../lib/checkUser.js"

const handler = async (m, { conn, text, usedPrefix, command, senderKey }) => {
  try {
    await conn.loading(m, conn)

    // ambil target user (kalau reply pakai quoted, kalau tidak pakai sender sendiri)
    const quotedSender = m.quoted ? await checkUser(conn, m.quoted.sender) : null
    const target = quotedSender || senderKey

    // ambil avatar
    const avatar = await conn.getProfileImage(target)

    let avatarBuffer
    try {
      avatarBuffer = await conn.getFile(avatar).then((res) => res.data)
    } catch {
      // fallback kalau avatar error
      avatarBuffer = await conn.getFile("https://i.ibb.co/2WzJd7S/default.jpg").then((res) => res.data)
    }

    const avatarUrl = await uploadFile(avatarBuffer)
    const name = await conn.getName(target)

    let payload

    // ✅ CASE 1: ada text + reply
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
      // ✅ CASE 2 & 3
      const finalText = text || m.quoted?.text

      if (!finalText) {
        return m.reply(`Masukan text\n\nContoh:\n${usedPrefix + command} halo`)
      }

      payload = {
        text: finalText,
        name,
        avatar: avatarUrl,
      }
    }

    // hit API
    const response = global.API("ryhar", "/maker/fakechat", payload, "apikey")

    // convert ke sticker
    const result = await sticker(false, response, global.config.stickpack, global.config.stickauth)

    await conn.sendFile(m.chat, result, "sticker.webp", "", m)
  } catch (e) {
    console.error(e)
    m.reply("Terjadi error: " + e.message)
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
