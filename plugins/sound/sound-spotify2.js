import axios from "axios"
import { fetchData } from "../../lib/func.js"

const handler = async (m, { conn, text, usedPrefix, command, isPrems }) => {
  try {
    if (!text) return m.reply(`Masukan judul lagu atau link spotify! \n\nContoh : \n${usedPrefix + command} rewrite the star \n${usedPrefix + command} https://open.spotify.com/track/65fpYBrI8o2cfrwf2US4gq`)
    await conn.loading(m, conn)
    
    let audioUrl = null;
    let caption = "";
    let thumbUrl = null;
    let trackId = "";

    const spotifyTrackRegex = /https?:\/\/open\.spotify\.com\/(?:intl-[^/]+\/)?track\/([A-Za-z0-9]+)/i
    
    if (spotifyTrackRegex.test(text)) {
      trackId = text.match(spotifyTrackRegex)[1]
      const spotifyUrl = `https://open.spotify.com/intl-id/track/${trackId}`
      const response2 = await fetchData(global.API("ryhar", "/downloader/spotify-audio", { url: spotifyUrl }, "apikey"))
      const result2 = response2.data
      audioUrl = result2.audio_url
      caption = `_*Spotify Download*_\n\nId : ${trackId}`
      if (result2.name) caption += `\nTitle: ${result2.name}`
    } else {
      const response = await fetchData(global.API("ryhar", "/internet/spotify", { query: text }, "apikey"))
      const searchResult = response.data
      if (!searchResult || searchResult.length === 0) throw new Error("Lagu tidak ditemukan!")
      const track = searchResult[0]
      trackId = track.id
      const defaultArtist = track.artists && track.artists.length > 0 ? track.artists.map(a => a.name).join(", ") : "Unknown"
      caption = `
_*${track.name}*_

Artist : ${defaultArtist}
Duration : ${track.duration || "Unknown"}
Id : ${trackId}
`.trim()
      thumbUrl = track.image
      
      const intlUrl = `https://open.spotify.com/intl-id/track/${trackId}`
      const response2 = await fetchData(global.API("ryhar", "/downloader/spotify-audio", { url: intlUrl }, "apikey"))
      const result2 = response2.data
      audioUrl = result2.audio_url
    }

    let chat = m
    if (thumbUrl) {
      chat = await conn.sendFile(m.chat, thumbUrl, false, caption, m, false, false, { smlcap: true, except: [trackId] })
    } else {
      chat = await conn.reply(m.chat, caption, m)
    }

    if (audioUrl) {
      await conn.sendFile(m.chat, audioUrl, null, null, chat, false, { mimetype: "audio/mpeg" })
    }

  } catch (e) {
    m.reply(`Error: ` + String(e))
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
