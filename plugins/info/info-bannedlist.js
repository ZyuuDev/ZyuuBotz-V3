import { msToDuration } from "../../lib/func.js"

let handler = async (m, { jid, conn }) => {
  let chats = Object.entries(global.db.data.chats).filter((chat) => chat[1].isBanned)
  let users = Object.entries(global.db.data.users).filter((user) => user[1].banned)
  let usersGroup = m.isGroup ? Object.entries(global.db.data.chats[m.chat].member || {}).filter((user) => user[1].banned) : []

  chats.sort((a, b) => b[1].isBannedTime - a[1].isBannedTime)
  users.sort((a, b) => b[1].bannedTime - a[1].bannedTime)
  usersGroup.sort((a, b) => b[1].bannedTime - a[1].bannedTime)

  let now = Date.now()

  let bannedChats = await Promise.all(
    chats.map(async ([jid], i) => {
      let name = (await conn.getName(jid)) || "Unknown"
      let bannedTime = global.db.data.chats[jid].isBannedTime
      let timeRemaining = bannedTime - now
      let banDuration = timeRemaining < 0 ? "Banned Permanently" : msToDuration(timeRemaining)

      return `
│ ${i + 1}. ${name}
│ ${jid}
│ ${banDuration}
`.trim()
    }),
  ).then((arr) => arr.join("\n│\n"))

  let bannedUsers = await Promise.all(
    users.map(async ([jid], i) => {
      let name = (await conn.getName(jid)) || "Unknown"
      let bannedTime = global.db.data.users[jid].bannedTime
      let timeRemaining = bannedTime - now
      let banDuration = timeRemaining < 0 ? "Banned Permanently" : msToDuration(timeRemaining)

      return `
│ ${i + 1}. ${name}
│ ${jid}
│ ${banDuration}
`.trim()
    }),
  ).then((arr) => arr.join("\n│\n"))

  let bannedUsersGroup = await Promise.all(
    usersGroup.map(async ([jid], i) => {
      let name = (await conn.getName(jid)) || "Unknown"
      let bannedTime = global.db.data.chats[m.chat].member[jid].bannedTime
      let timeRemaining = bannedTime - now
      let banDuration = timeRemaining < 0 ? "Banned Permanently" : msToDuration(timeRemaining)

      return `
│ ${i + 1}. ${name}
│ ${jid}
│ ${banDuration}
`.trim()
    }),
  ).then((arr) => arr.join("\n│\n"))

  m.reply(
    `
┌ *Daftar Chat Terbanned*
│ Total: ${chats.length} Chat
${bannedChats}
└────

┌ *Daftar User Terbanned*
│ Total: ${users.length} User
${bannedUsers}
└────

${
  m.isGroup
    ? `
┌ *Daftar User Terbanned Di Group Ini*
│ Total: ${usersGroup.length} User
${bannedUsersGroup}
└────`.trim()
    : ""
}
`.trim(),
  )
}

handler.help = ["bannedlist"]
handler.tags = ["info"]
handler.command = /^(listban(ned)?|ban(ned)?list|daftarban(ned)?)$/i
export default handler
