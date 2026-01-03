let handler = async (m, { conn, usedPrefix, text, command, groupMetadata }) => {
  if (!text) return m.reply(`Tolong masukkan opsi pengaturan grup!\n\nContoh:\n${usedPrefix + command} open\n${usedPrefix + command} close`)
  let groupName = groupMetadata.subject || "this group"

  if (/open/i.test(text)) {
    await conn.groupSettingUpdate(m.chat, "not_announcement")
    m.reply(`The group ${groupName} is now open for all members to send messages.`)
  } else if (/close/i.test(text)) {
    await conn.groupSettingUpdate(m.chat, "announcement")
    m.reply(`The group ${groupName} is now closed. Only admins can send messages.`)
  }
}
handler.help = ["group"]
handler.tags = ["group"]
handler.command = /^(group)$/i

handler.admin = true
handler.botAdmin = true

export default handler
