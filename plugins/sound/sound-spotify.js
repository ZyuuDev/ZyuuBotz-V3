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

Artist : ${result.artists.map(a => a.name).join(", ")}
${result.duration ? `Duration : ${result.duration}` : ""}
${result.release_date ? `Release : ${result.release_date}` : ""}
Id : ${result.id}

Album Info :
• Name : ${result.album.name}
• Id : ${result.album.id}
`.trim()

      let chat = await conn.sendFile(m.chat, result.image || result.album.url, false, caption, m, false, false, { smlcap: true, except: [result.id, result.album.id] })

      await conn.sendFile(m.chat, result.audio_url, null, null, chat, false, { mimetype: "audio/mpeg" })
    } else {
      // search mode
      let response = await fetchData(global.API("ryhar", "/internet/spotify", { query: text }, "apikey"))

      let result = response.data
      let list = result.map((v, i) => {
        return [`${usedPrefix + command} ${v.url}`, (i + 1).toString(), `${v.name} \nArtist By ${v.artists.map(a => a.name).join(", ")}`]
      })

      const contextInfo = await getAdReply(conn, result[0].name, `Artist By ${result[0].artists[0].name}`, result[0].image, null, null)

      await conn.textList(m.chat, `Terdapat *${result.length} Hasil* \nSilahkan pilih lagu yang kamu mau!`, false, list, m, { ...contextInfo })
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
