export async function before(m, { conn, isAdmin, isBotAdmin }) {
  if (m.sender.endsWith("@newsletter")) return !0
  if (m.fromMe || !m.isGroup) return
  let isVn = m.mtype
  let chat = global.db.data.chats[m.chat]
  if (chat.antiVn) {
    if (/opus/i.test(isVn)) {
      if (!isAdmin || isBotAdmin) {
        conn.sendMessage(m.chat, { delete: m.key })
      }
    }
  }
  return !0
}
