import { checkUser } from "../../lib/checkUser.js"

let handler = async (m, { conn, senderKey }) => {
  try {
    await conn.loading(m, conn)
    let who
    if (m.isGroup) who = m.mentionedJid[0] ? m.mentionedJid[0] : m.quoted ? m.quoted.sender : senderKey
    else who = senderKey

    const quotedKey = await checkUser(conn, who)

    let pp = await conn.getProfileImage(quotedKey)
    await conn.sendFile(m.chat, pp, "profile.jpg", `@${quotedKey.split`@`[0]}`, m, null, { mentions: [quotedKey] })
  } finally {
    await conn.loading(m, conn, true)
  }
}
handler.help = ["getprofile"]
handler.tags = ["tools"]
handler.command = /^(get(pp|profile))$/i

handler.group = true
handler.limit = true
export default handler
