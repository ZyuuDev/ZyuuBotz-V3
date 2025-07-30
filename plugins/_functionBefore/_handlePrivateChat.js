import { getLidFromJid } from '../../lib/checkUser.js'

export default async function handler(m) {
  if (m.isGroup) return
  if (!m.sender.endsWith('@s.whatsapp.net')) return
  try {
    let users = global.db.data.users
    let user = users[m.sender]
    let lid = await getLidFromJid(m.sender, conn)
    let isInDB = global.db.data.users[lid]
    if (typeof isInDB === 'object' && typeof user === 'object') {
      users[m.sender] = { ...users[lid], lid: lid }
      delete users[lid]
      console.log(`Migrated lid ${lid} to ${m.sender}`)
    }
  } catch (e) {
    console.error('Error in _handlePrivateChat:', e)
  }
}