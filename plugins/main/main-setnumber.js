let handler = async (m, { conn, text, senderKey }) => {
  if (senderKey.endsWith("@s.whatsapp.net")) return m.reply("Nomor kamu sudah ada di database!")

  if (!text) return m.reply(`Masukan Nomor kamu! \n\nContoh: \n${usedPrefix + command} 628xxxx`)

  const number = normalizePhoneID(text)

  const data = await conn.onWhatsApp(number)
  if (!data?.length || !data[0]?.jid) {
    return conn.reply(m.chat, `Nomor ${number} tidak terdaftar di WhatsApp`, m)
  }

  const user = global.db.data.users
  const jid = number + "@s.whatsapp.net"
  const lid = m.sender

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
}
handler.help = ["setnumber"]
handler.tags = ["main"]
handler.command = /^(setnumber)$/i
export default handler

function normalizePhoneID(input) {
  if (!input) return null

  let phone = String(input).replace(/\D/g, "")

  if (phone.startsWith("0")) {
    phone = "62" + phone.slice(1)
  } else if (phone.startsWith("8")) {
    phone = "62" + phone
  } else if (phone.startsWith("620")) {
    phone = "62" + phone.slice(3)
  }

  return phone
}
