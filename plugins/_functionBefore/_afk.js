import { checkUser } from "../../lib/checkUser.js"
import { delay, msToDuration } from "../../lib/func.js"

export async function before(m, { senderKey, conn, setting }) {
  if (m.fromMe || !m.isGroup) return
  if (!/lid|@s.whatsapp.net/.test(senderKey)) return
  if (!m.text && !/sticker|image/i.test(m.mediaType)) return
  let user = global.db.data.users[senderKey]

  if (user.afk > -1) {
    await conn.readAndComposing(m)
    if (setting.delay > 0) await delay(setting.delay)
    await m.reply(
      `
${await conn.tagUser(senderKey)} berhenti AFK${user.afkReason ? " setelah " + user.afkReason : ""}
Selama ${msToDuration(Date.now() - user.afk)}
`.trim(),
      false,
      { mentions: [senderKey] },
    )
    user.afk = -1
    user.afkReason = ""
  }
  let quotedKey = null
  if (m.quoted) {
    quotedKey = await checkUser(m, m.quoted.sender)
  }
  let jids = [...new Set([...(m.mentionedJid || []), ...(quotedKey ? [quotedKey] : [])])]
  for (let jid of jids) {
    let users = global.db.data.users[jid]
    if (!users) continue
    if (!users.afk || users.afk < 0) continue
    await conn.readAndComposing(m)
    if (setting.delay > 0) await delay(setting.delay)
    await m.reply(
      `
Jangan tag dia!
Dia sedang AFK ${users.afkReason ? "dengan alasan " + users.afkReason : "tanpa alasan"}
Selama ${msToDuration(Date.now() - users.afk)}
`.trim(),
    )
  }
  return !0
}
