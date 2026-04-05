import { toSHA256 } from "../../lib/func.js"

export async function before(m, { conn, senderKey }) {
  if (!/lid|@s.whatsapp.net/.test(senderKey)) return
  if (!m.quoted && !m.quoted?.fromMe) return

  let quotedHash = toSHA256(m.quoted.text)
  let id = Object.keys(global.db.data.bots.replyText).find((v) => global.db.data.bots.replyText[v].text === quotedHash)
  let replyText = global.db.data.bots.replyText[id]

  if (id && !replyText.input) {
    if (replyText.command) {
      replyText.input = true
      let command = replyText.command.replace("INPUT", m.text)
      conn.preSudo(command, senderKey, m).then(async (_) => {
        conn.ev.emit("messages.upsert", _)
      })
    } else if (Array.isArray(replyText.list)) {
      let command = replyText.list.find((v) => v[1].toLowerCase() === m.text.toLowerCase())
      if (command) {
        conn.preSudo(command[0], senderKey, m).then(async (_) => {
          conn.ev.emit("messages.upsert", _)
        })
      }
    }
    return !0
  }
  return !0
}
