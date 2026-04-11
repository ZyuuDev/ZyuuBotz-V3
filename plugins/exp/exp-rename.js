import { createHash } from "crypto"

let handler = async (m, { conn, text, usedPrefix, command, senderKey }) => {
  let user = global.db.data.users[senderKey]
  if (!user?.registered) return m.reply(`Daftar dulu lewat *${usedPrefix}daftar*`)
  if (!text) return m.reply(`Format: *${usedPrefix + command} NamaBaru*`)
  if (text.length < 3 || text.length > 30) return m.reply("Nama 3-30 karakter!")

  try {
    await conn.loading(m, conn)
    let old = user.name
    user.name = text.trim()

    let pp = await conn.getProfileImage(senderKey)
    let sn = createHash("md5").update(senderKey).digest("hex").slice(0, 12)

    let cap = `
┏─• *Rename*
│▸ *Status:*☑️ Succes
│▸ *Nama Lama:* ${old}
│▸ *Nama Baru:* ${user.name}
┗────···

Identitas kamu telah berhasil diperbarui dalam database!
`.trim()

    await conn.sendFile(m.chat, pp, user.name + ".jpeg", cap, m, false, false, { smlcap: true, except: [sn] })
  } finally {
    await conn.loading(m, conn, true)
  }
}

handler.help = ["rename"]
handler.tags = ["xp"]
handler.command = /^(rename|gantinama)$/i
handler.private = true

export default handler
