import axios from "axios"
const regex = /^https:\/\/www\.instagram\.com\/[a-zA-Z0-9-_\/?&=]+$/i

const handler = async (m, { conn, args, usedPrefix, command }) => {
  try {
    if (!args[0]) return m.reply(`Masukan Urls!\n\nContoh:\n${usedPrefix + command} https://www.instagram.com/p/Cq8o8QZupaE/?igshid=YmMyMTA2M2Y=`)
    const isLink = args[0].match(regex)
    if (!isLink && !/instagram-download/i.test(command)) return m.reply("Itu bukan link instagram!")
    await conn.loading(m, conn)
    if (/instagram-download/i.test(command)) {
      return await conn.sendFile(m.chat, args[0], "", "", m)
    }
    const response = await axios.get(global.API("ryhar", "/api/downloader/instagram", { url: args[0] }, "apikey"))
    const { result } = response.data
    const caption = `
*Instagram Downloader*

Username : ${result.meta.username}
Likes : ${result.meta.like_count}
Comments : ${result.meta.comment_count}

Description : 
${result.meta.title}
`.trim()
    if (result.url.length > 1) {
      let list = result.url.map((v, i) => {
        return [`${usedPrefix}instagram-download ${v.url}`, (i + 1).toString(), `Result ke ${i + 1}`]
      })
      await conn.textList(m.chat, `Terdapat *${result.url.length} Hasil* \nSilahkan pilih mana yang mau kamu Download!`, result.url[0].url, list, m, { noList: true })
    } else {
      await conn.sendFile(m.chat, result.url[0].url, "", caption, m)
    }
  } finally {
    await conn.loading(m, conn, true)
  }
}
handler.help = ["instagram"]
handler.tags = ["downloader"]
handler.command = /^(instagram(mp4|dl|-download)?|ig(mp4|dl)?)$/i
handler.limit = true
export default handler
