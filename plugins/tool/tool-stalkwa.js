import { msToTime } from "../../lib/func.js"
import { checkUser } from "../../lib/checkUser.js"

const handler = async (m, { conn, usedPrefix, command, text }) => {
  const target = m.mentionedJid[0] ? m.mentionedJid[0] : m.quoted ? m.quoted.sender : text ? text.replace(/[^0-9]/g, "") + "@s.whatsapp.net" : false
  if (!target) return m.reply(`Masukan nomor yang ingin kamu stalk! \n\nContoh: \n${usedPrefix + command} 628xxxx`)

  const quotedKey = await checkUser(conn, target)

  const data = ((await conn.onWhatsApp(quotedKey)) || {})[0] || {}
  if (!data.exists) return m.reply("Nomor tersebut tidak valid!")
  const bio = await conn.fetchStatus(quotedKey)
  const pp = await conn.getProfileImage(quotedKey)
  const caption = `
Username: ${await conn.getName(quotedKey)}
Bio: ${bio[0].status ? bio[0].status.status : "Tidak Ada Bio!"}${
    bio[0].status.setAt
      ? `
CreatedAt: ${msToTime(bio[0].status.setAt)}`
      : ""
  }
ID: ${bio[0].id}
`.trim()
  await conn.sendFile(m.chat, pp, "profile.jpg", caption, m)
}

handler.help = ["stalkwa"]
handler.tags = ["tool"]
handler.command = /^(stalk(wa|whatsapp))$/i
export default handler
