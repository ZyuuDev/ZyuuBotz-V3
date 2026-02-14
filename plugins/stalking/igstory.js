import { fetchData } from "../../lib/func.js"

let handler = async (m, { conn, command, usedPrefix, text }) => {
  if (!text) return m.reply(`Masukan username ig!\n\nContoh:\n${usedPrefix + command} ryhar_hr4`)

  try {
    await conn.loading(m, conn)

    if (command.includes("download")) {
      return await conn.sendFile(m.chat, text, "", "Berhasil mengunduh story", m)
    }

    const { data } = await fetchData(global.API("ryhar", "/stalk/igstory", { username: text }, "apikey"))

    if (!data) return m.reply("User tersebut tidak memiliki story")

    let caption = `*S T O R Y - I N S T A G R A M*\n\n`

    caption += `*Username :* ${data.username}\n`
    caption += `_${data.username} memiliki ${data.stories} story_`

    const list = data.recentPosts.map((v, i) => {
      return [`${usedPrefix}igstory-download ${v.url}`, (i + 1).toString(), `Story ke ${i + 1}`]
    })

    if (data.recentPosts.length) {
      await conn.textList(m.chat, caption, data.profilePic, list, m)
    } else {
      await conn.sendFile(m.chat, data.profilePic, "", caption, m)
    }
  } finally {
    await conn.loading(m, conn, true)
  }
}

handler.help = ["igstory"]
handler.tags = ["stalking"]
handler.command = /^(ig|instagram)story(-download)?$/i
handler.limit = true

export default handler
