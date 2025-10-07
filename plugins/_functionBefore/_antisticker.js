export async function before(m, { isAdmin, isBotAdmin, conn }) {
  if (m.sender.endsWith("@newsletter")) return !0
  if (m.fromMe || !m.isGroup) return
  let chat = global.db.data.chats[m.chat]
  let isSticker = m.mtype
  if (chat.antiSticker && isSticker === "stickerMessage") {
    if (!isAdmin || isBotAdmin) {
      await conn.sendMessage(m.chat, { delete: m.key })
    }
  }
  return !0
}
