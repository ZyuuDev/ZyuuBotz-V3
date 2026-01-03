import { groups } from "../../lib/func.js"

let handler = async (m, { conn }) => {
  try {
    let now = Date.now()
    let groupList = groups(conn)
    let txt = []

    for (let jid of groupList) {
      try {
        // Safe access to user data with fallback
        let user = global.db?.data?.chats?.[jid]?.member || {}
        let members = Object.entries(user)
          .filter(([, data]) => data?.jid && data.jid !== conn.user?.jid)
          .sort(([, a], [, b]) => (b.chat || 0) - (a.chat || 0))

        let chatToday = members.reduce((sum, [, { chat }]) => sum + (chat || 0), 0)
        let chatTotal = members.reduce((sum, [, { chatTotal }]) => sum + (chatTotal || 0), 0)

        // Safe access to group name and metadata
        let groupName = await conn.getName(jid).catch(() => "Unknown Group")
        let isReadOnly = conn.chats?.[jid]?.metadata?.read_only || false
        let groupStatus = isReadOnly ? "Left" : "Joined"

        let expiration = global.db?.data?.chats?.[jid]?.expired
        let expiredText = typeof expiration === "number" && expiration > now ? msToDate(expiration - now) : "*Tidak Diatur Expired Group*"

        txt.push(`${groupName}\n${jid} [${groupStatus}]\n${expiredText}\nTotal chat group hari ini: ${toRupiah(chatToday)}\nTotal semua chat: ${toRupiah(chatTotal)}\n\n`)
      } catch (err) {
        console.error(`Error processing group ${jid}:`, err)
        txt.push(`Error loading group: ${jid}\n\n`)
      }
    }

    let totalGroups = groupList.length
    let message = `List Groups:\nTotal Group: ${totalGroups}\n\n${txt.join("")}`.trim()

    await m.reply(message)
  } catch (error) {
    console.error("Error in grouplist handler:", error)
    await m.reply("❌ Terjadi kesalahan saat mengambil daftar grup.")
  }
}

handler.help = ["grouplist"]
handler.tags = ["group"]
handler.command = /^(group(s|list)|(s|list)group)$/i
handler.owner = true

export default handler

function msToDate(ms) {
  let days = Math.floor(ms / (24 * 60 * 60 * 1000))
  let hours = Math.floor((ms % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000))
  let minutes = Math.floor((ms % (60 * 60 * 1000)) / (60 * 1000))
  return `${days} Days\n${hours} Hours\n${minutes} Minutes`
}

function toRupiah(number) {
  return new Intl.NumberFormat("id-ID").format(number)
}
