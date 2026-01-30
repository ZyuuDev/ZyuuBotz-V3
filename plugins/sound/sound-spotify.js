import axios from "axios"
import { getAdReply, fetchData } from "../../lib/func.js"

let handler = async (m, { conn, text, usedPrefix, command, isPrems }) => {
  try {
    if (!text) return m.reply(`Masukan judul lagu atau link spotify! \n\nContoh : \n${usedPrefix + command} rewrite the star \n${usedPrefix + command} https://open.spotify.com/intl-id/track/65fpYBrI8o2cfrwf2US4gq`)

    await conn.loading(m, conn)

    // regex support intl-id & non-intl
    const spotifyTrackRegex = /https?:\/\/open\.spotify\.com\/(?:intl-[^/]+\/)?track\/([A-Za-z0-9]+)/i

    if (spotifyTrackRegex.test(text)) {
      // ambil ID saja
      const id = text.match(spotifyTrackRegex)[1]

      // paksa pakai intl-id
      const spotifyUrl = `https://open.spotify.com/intl-id/track/${id}`

      let response = await fetchData(global.API("ryhar", "/downloader/spotify-audio", { url: spotifyUrl }, "apikey"))

      let result = response.data
      let caption = `
_*${result.name}*_

Artist : ${result.artists[0].name}
Duration : ${convertMsToMinSec(result.duration_ms)}
Popularity : ${result.popularity}
Id : ${result.id}

Album Info :
• Name : ${result.album.name}
• Release : ${result.album.release_date}
• Id : ${result.album.id}
`.trim()

      let chat = await conn.sendFile(m.chat, result.album.images[0].url, false, caption, m, false, false, { smlcap: true, except: [result.id, result.album.id] })

      await conn.sendFile(m.chat, result.audio_url, null, null, chat, false, { mimetype: "audio/mpeg" })
    } else {
      // search mode
      let response = await fetchData(global.API("ryhar", "/internet/spotify", { query: text }, "apikey"))

      let result = response.data
      let list = result.items.map((v, i) => {
        // paksa link hasil search juga intl-id
        const intlUrl = v.external_urls.spotify.replace("open.spotify.com/", "open.spotify.com/intl-id/")

        return [`${usedPrefix + command} ${intlUrl}`, (i + 1).toString(), `${v.name} \nArtist By ${v.artists[0].name}`]
      })

      const contextInfo = await getAdReply(conn, result.items[0].name, `Artist By ${result.items[0].artists[0].name}`, result.items[0].album.images[0].url, null, null)

      await conn.textList(m.chat, `Terdapat *${result.items.length} Hasil* \nSilahkan pilih lagu yang kamu mau!`, false, list, m, { ...contextInfo })
    }
  } finally {
    await conn.loading(m, conn, true)
  }
}

handler.help = ["spotify"]
handler.tags = ["sound"]
handler.command = /^spotify$/i
handler.onlyprem = true
handler.limit = true
export default handler

function convertMsToMinSec(ms) {
  let seconds = Math.floor(ms / 1000)
  let minutes = Math.floor(seconds / 60)
  let remainingSeconds = seconds % 60
  return `${minutes}:${remainingSeconds.toString().padStart(2, "0")}`
}
