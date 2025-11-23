export async function before(m, { conn }) {
  if (m.isGroup) {
    const groupMetadata = (conn.chats[m.chat] || {}).metadata || (await conn.groupMetadata(m.chat).catch(() => null))
    if (!groupMetadata || groupMetadata.addressingMode !== "lid") return

    const user = global.db.data.users
    try {
      for (const participant of groupMetadata.participants) {
        if (!participant.phoneNumber || !participant.id) continue
        const jid = conn.decodeJid(participant.phoneNumber)
        const id = conn.decodeJid(participant.id)

        if (!user[jid] && user[id]) {
          user[jid] = { ...user[id], id: id }
          delete user[id]
          console.log(`Migrated id ${id} to ${jid}`)
        } else if (user[jid] && user[id]) {
          if (typeof user[id].exp === "number" && typeof user[jid].exp === "number") {
            if (user[id].exp > user[jid].exp) {
              user[jid] = { ...user[id], id: id }
              delete user[id]
              console.log(`Replaced jid ${jid} with id ${id} (higher exp)`)
            } else {
              // Jika exp sama atau lebih kecil, hapus id tanpa mengubah jid
              user[jid] = { ...user[jid], id: id }
              delete user[id]
              console.log(`Kept jid ${jid}, deleted id ${id}`)
            }
          } else {
            // Jika exp tidak vaid, hapus id untuk bersihkan
            delete user[id]
            console.log(`Deleted id ${id} due to invaid exp`)
          }
        }
      }
    } catch (error) {
      console.error("Error in user migration:", error)
    }
  }
}
