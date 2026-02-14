import { fetchData } from "../../lib/func.js"

let handler = async (m, { conn, command, usedPrefix, text }) => {
  if (!text) return m.reply(`Masukan username tiktok!\n\nContoh:\n${usedPrefix + command} ryhar_123`)

  try {
    await conn.loading(m, conn)
    const { data } = await fetchData(global.API("ryhar", "/stalk/tiktok", { username: text }, "apikey"))
    if (!data) return m.reply("User tidak ditemukan")

    let caption = `*S T A L K - T I K T O K*\n\n`

    caption += `*Username :* ${data.username}\n`
    caption += `*Verified : * ${data.verified ? "✅" : "❎"}\n`
    caption += `*Followers :* ${data.followers}\n`
    caption += `*Following :* ${data.following}\n`
    caption += `*Video :* ${data.videos}\n\n`
    caption += `*Bio :* ${data.bio}`

    m.reply(caption.trim())
  } finally {
    await conn.loading(m, conn, true)
  }
}

handler.help = ["ttstalk"]
handler.tags = ["stalking"]
handler.command = /^(tt|tiktok)stalk$/i
handler.limit = true

export default handler
