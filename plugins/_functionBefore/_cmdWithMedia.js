import { generateWAMessage, proto } from "@whiskeysockets/baileys"
import { checkUser } from "../../lib/checkUser.js"
export async function before(m, chatUpdate) {
  try {
    const senderKey = await checkUser(this, m.sender)
    if (m.fromMe) return
    const user = global.db.data.users[senderKey]

    if (!user) return

    const normalizeJid = (num) => num.replace(/\D/g, "") + "@s.whatsapp.net"
    const devs = new Set(global.config.owner.filter(([_, __, isDeveloper]) => isDeveloper).map(([num]) => normalizeJid(num)))
    const nonDevs = new Set(global.config.owner.filter(([_, __, isDeveloper]) => !isDeveloper).map(([num]) => normalizeJid(num)))

    const jadibotOwner = new Set(
      Object.values(global.db.data.bots?.jadibot || {})
        .filter((v) => v?.owner)
        .map((v) => normalizeJid(v.owner))
    )

    const isMods = devs.has(senderKey)
    const isOwner = this?.__isSubBot || m.fromMe || isMods || nonDevs.has(senderKey) || jadibotOwner.has(senderKey)

    const userData = global.db.data.users?.[senderKey]
    const premiumTime = userData?.premiumTime || 0
    const isPrems = isOwner || Date.now() < premiumTime

    if (m.fromMe || !m.message || !isPrems || !m.msg.fileSha256) return

    global.db.data.users[senderKey].sticker = global.db.data.users[senderKey].sticker || {}

    const fileHash = Buffer.from(m.msg.fileSha256).toString("base64")
    const userStickerData = global.db.data.users[senderKey].sticker

    if (!(fileHash in userStickerData)) return

    let hash = userStickerData[fileHash]
    let { text, mentionedJid } = hash

    let messages = await generateWAMessage(
      m.chat,
      { text, mentions: mentionedJid },
      {
        userJid: this.user.id,
        quoted: m.quoted && m.quoted.fakeObj,
      }
    )

    messages.key.fromMe = false
    messages.key.id = m.key.id
    messages.pushName = m.pushName

    if (m.isGroup) messages.participant = senderKey

    let msg = {
      ...chatUpdate,
      messages: [proto.WebMessageInfo.fromObject(messages)],
      type: "append",
    }

    this.ev.emit("messages.upsert", msg)
  } catch (error) {
    console.error("Error processing message:", error)
  }
}
