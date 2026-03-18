import { getLidFromJid } from "../../lib/checkUser.js"

let handler = async (m, { conn, text, senderKey }) => {
  if (senderKey.endsWith("@s.whatsapp.net")) return m.reply("Nomor kamu sudah ada di database!")

  if (!text) return m.reply(`Masukan Nomor kamu! \n\nContoh: \n${usedPrefix + command} 628xxxx`)

  const number = normalizePhoneID(text)

  if (!number) return m.reply("Nomor kamu tidak valid!")

  const jid = number + "@s.whatsapp.net"
  const lid = m.sender

  const user = global.db.data.users

  const data = await conn.onWhatsApp(jid)
  if (!data?.length || !data[0]?.jid) {
    return conn.reply(m.chat, `Nomor ${number} tidak terdaftar di WhatsApp`, m)
  }

  const userLid = await getLidFromJid(jid, conn)

  if (userLid && userLid !== lid) {
    return conn.reply(m.chat, `Masukan nomor whatsapp yang saat ini kamu gunakan`, m)
  }

  if (!user[jid] && user[lid]) {
    user[jid] = { ...user[lid], lid: lid }
    delete user[lid]
  } else if (user[jid] && user[lid]) {
    if (typeof user[lid].exp === "number" && typeof user[jid].exp === "number") {
      if (user[lid].exp > user[jid].exp) {
        user[jid] = { ...user[lid], lid: lid }
        delete user[lid]
      } else {
        user[jid] = { ...user[jid], lid: lid }
        delete user[lid]
      }
    } else {
      delete user[lid]
    }
  }

  await conn.reply(m.chat, `Nomor ${number} berhasil disimpan di database`, m)
}
handler.help = ["setnumber"]
handler.tags = ["main"]
handler.command = /^(setnumber)$/i
export default handler

function normalizePhoneID(input) {
  if (!input) return null

  let phone = String(input).replace(/\D/g, "")

  if (phone.startsWith("00")) {
    phone = phone.slice(2)
  }

  if (phone.startsWith("0")) {
    phone = "62" + phone.slice(1)
  } else if (phone.startsWith("8")) {
    phone = "62" + phone
  }

  if (!phone.startsWith("62")) return null
  if (phone.length < 11 || phone.length > 14) return null

  return phone
}
