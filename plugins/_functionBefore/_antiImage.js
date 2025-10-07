export async function before(m, { conn }) {
  if (m.sender.endsWith("@newsletter")) return !0
  if (!m.isGroup) return !0
  const chat = global.db.data.chats[m.chat]
  if (chat.antiImage) {
    if (/image/.test(m.mtype)) {
      await conn.sendMessage(m.chat, { delete: m.key })
    }
  }
  return !0
}
