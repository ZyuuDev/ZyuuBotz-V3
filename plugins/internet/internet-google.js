import axios from "axios"

const handler = async (m, { conn, usedPrefix, command, text }) => {
  if (!text) {
    return conn.reply(m.chat, `Masukan Text Yang Ingin Dicari\n\nContoh :\n${usedPrefix + command} Kapan Google Dibuat`, m)
  }

  try {
    await conn.loading(m, conn)
    const url = "https://google.com/search?q=" + encodeURIComponent(text)
    const imageUrl = await global.API("ryhar", "/api/tools/ssweb", { url }, "apikey")

    const data = await googleSearch(text)

    let message = `*Hasil Pencarian Google*\n\n`
    data.forEach(({ title, link, snippet }, index) => {
      message += `*${title}*\n_${link}_\n${snippet}\n\n`
    })

    await conn.sendFile(m.chat, imageUrl, "", message, m)
  } finally {
    await conn.loading(m, conn, true)
  }
}

handler.help = ["google"]
handler.tags = ["internet"]
handler.command = /^google$/i
handler.limit = true
export default handler

const googleSearch = async (query) => {
  try {
    const response = await axios.get(`https://www.googleapis.com/customsearch/v1?q=${encodeURIComponent(query)}&key=AIzaSyAajE2Y-Kgl8bjPyFvHQ-PgRUSMWgBEsSk&cx=e5c2be9c3f94c4bbb`)
    return response.data.items
  } catch (error) {
    console.error(error)
    return []
  }
}
