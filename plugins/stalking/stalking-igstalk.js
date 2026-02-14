import { fetchData } from "../../lib/func.js"

let handler = async (m, { conn, command, usedPrefix, text }) => {
  if (!text) return m.reply(`Masukan username ig!\n\nContoh:\n${usedPrefix + command} ryhar_hr4`)

  try {
    await conn.loading(m, conn)
    const { data } = await fetchData(global.API("ryhar", "/stalk/instagram", { username: text }, "apikey"))
    if (!data) return m.reply("User tidak ditemukan")

    let caption = `*S T A L K - I N S T A G R A M*\n\n`

    caption += `*Username :* ${data.username}\n`
    caption += `*Fullname :* ${data.fullName}\n`
    caption += `*Followers :* ${data.followers}\n`
    caption += `*Following :* ${data.following}\n`
    caption += `*Post :* ${data.posts}\n\n`
    caption += `*Bio :* ${data.biography}\n\n`

    caption += `_Berikut adalah *${data.recentPosts.length}* postingan terakhir dari ${data.username}_`

    const list = data.recentPosts.map((v, i) => {
      return [`${usedPrefix}ig ${v.link}`, (i + 1).toString(), `Postingan ke ${i + 1}`]
    })

    if (data.recentPosts.length) {
      await conn.textList(m.chat, caption.trim(), data.profilePic, list, m)
    } else {
      await conn.sendFile(m.chat, data.profilePic, "", caption.trim(), m)
    }
  } finally {
    await conn.loading(m, conn, true)
  }
}

handler.help = ["igstalk"]
handler.tags = ["stalking"]
handler.command = /^(ig|instagram)stalk$/i
handler.limit = true

export default handler
