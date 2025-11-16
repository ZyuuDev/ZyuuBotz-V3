export async function before(m, { conn }) {
  if (m.isGroup) {
    const groupMetadata = (conn.chats[m.chat] || {}).metadata || (await conn.groupMetadata(m.chat).catch(() => null))
    if (!groupMetadata || groupMetadata.addressingMode !== "lid") return

    const user = global.db.data.users
    try {
      for (const participant of groupMetadata.participants) {
        if (!participant.jid || !participant.lid) continue // Skip jika properti tidak ada
        const jid = conn.decodeJid(participant.jid)
        const lid = conn.decodeJid(participant.lid)

        if (!user[jid] && user[lid]) {
          user[jid] = { ...user[lid], lid: lid }
          delete user[lid]
          console.log(`Migrated lid ${lid} to ${jid}`)
        } else if (user[jid] && user[lid]) {
          if (typeof user[lid].exp === "number" && typeof user[jid].exp === "number") {
            if (user[lid].exp > user[jid].exp) {
              user[jid] = { ...user[lid], lid: lid }
              delete user[lid]
              console.log(`Replaced jid ${jid} with lid ${lid} (higher exp)`)
            } else {
              // Jika exp sama atau lebih kecil, hapus lid tanpa mengubah jid
              user[jid] = { ...user[jid], lid: lid }
              delete user[lid]
              console.log(`Kept jid ${jid}, deleted lid ${lid}`)
            }
          } else {
            // Jika exp tidak valid, hapus lid untuk bersihkan
            delete user[lid]
            console.log(`Deleted lid ${lid} due to invalid exp`)
          }
        }
      }
    } catch (error) {
      console.error("Error in user migration:", error)
    }
  }
}
