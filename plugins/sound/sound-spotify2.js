import axios from "axios"
import { fetchData } from "../../lib/func.js"

const handler = async (m, { conn, text, usedPrefix, command, isPrems }) => {
  try {
    if (!text) return m.reply(`Masukan judul lagu atau link spotify! \n\nContoh : \n${usedPrefix + command} rewrite the star \n${usedPrefix + command} https://open.spotify.com/track/65fpYBrI8o2cfrwf2US4gq`)
    await conn.loading(m, conn)
    const response = await fetchData(global.API("ryhar", "/internet/spotify", { query: text }, "apikey"))
    const result = response.data
    const { external_urls, name, artists, album, duration_ms, popularity, id } = result.items[0]
    const caption = `
_*${name}*_

Artist : ${artists[0].name}
Duration : ${convertMsToMinSec(duration_ms)}
Popularity : ${popularity}
Id : ${id}

Album Info :
• Name : ${album.name}
• Release : ${album.release_date}
• Id : ${album.id}
`.trim()
    const intlUrl = external_urls.spotify.replace("open.spotify.com/", "open.spotify.com/intl-id/")
    const chat = await conn.sendFile(m.chat, album.images[0].url, false, caption, m, false, false, { smlcap: true, except: [id, album.id] })
    const response2 = await fetchData(global.API("ryhar", "/downloader/spotify-audio", { url: intlUrl }, "apikey"))
    const result2 = response2.data
    await conn.sendFile(m.chat, result2.audio_url, null, null, chat, false, { mimetype: "audio/mpeg" })
  } finally {
    await conn.loading(m, conn, true)
  }
}
handler.help = ["spotify2"]
handler.tags = ["sound"]
handler.command = /^spotify2$/i
handler.onlyprem = true
handler.limit = true
export default handler

function convertMsToMinSec(ms) {
  const seconds = Math.floor(ms / 1000)
  const minutes = Math.floor(seconds / 60)
  const remainingSeconds = seconds % 60
  return `${minutes}:${remainingSeconds.toString().padStart(2, "0")}`
}
