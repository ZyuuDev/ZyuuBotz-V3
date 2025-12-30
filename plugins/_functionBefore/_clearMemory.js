export default function before(m, { conn }) {
  const MILLISECONDS_PER_DAY = process.env.MILLISECONDS_PER_DAY

  const bot = global.db?.data?.bots
  if (bot?.replyText) {
    const oneDayAgo = Date.now() - MILLISECONDS_PER_DAY
    for (const id in bot.replyText) {
      if (bot.replyText[id]?.time < oneDayAgo) {
        delete bot.replyText[id]
      }
    }
  }

  const FIVE_MINUTES = 5 * 60 * 1000
  const limit = Date.now() - FIVE_MINUTES
  const chats = conn.chats || {}

  for (const jid in chats) {
    const messages = chats[jid]?.messages
    if (!messages) continue

    for (const msgId in messages) {
      const msg = messages[msgId]
      const ts = msg?.messageTimestamp ? Number(msg.messageTimestamp) * 1000 : 0

      if (!ts || ts < limit) {
        console.log("Deleting message", msgId, "from chat", jid)
        delete conn.chats[jid].messages[msgId]
      }
    }
  }
}
