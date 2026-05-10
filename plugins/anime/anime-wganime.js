import { fetchData } from "../../lib/func.js"

let handler = async (m, { conn, usedPrefix, command, text }) => {
  switch (command) {
    case "wganime-detail": {
      if (!text) return m.reply(`Masukan link WGAnime! \n\nContoh : \n${usedPrefix + command} https://wganime.tech/anime/borot-sub-indo`)
      
      try {
        let url = global.API("ryhar", "/anime/wganime-detail", { url: text }, "apikey")
        let data = await fetchData(url)
        if (!data || !data.success) return m.reply(data?.message || "Detail anime tidak ditemukan")
        
        let { title, image, episodes } = data.data
        let caption = `*${title}*\n\nSilahkan pilih episode yang ingin kamu download!`.trim()
        
        let list = episodes.map((v, i) => {
          return [`${usedPrefix}wganime-download ${v.url}`, (i + 1).toString(), `${v.title}`]
        })
        
        await conn.textList(m.chat, caption, false, list, m)
      } catch (e) {
        console.error("Error WGAnime detail:", e)
        return m.reply("Terjadi kesalahan saat mengambil detail anime.")
      }
      break
    }
    case "wganime-download": {
      if (!text) return m.reply(`Masukan link episode WGAnime! \n\nContoh : \n${usedPrefix + command} https://wganime.tech/episode/btr-ng-episode-291-sub-indo`)
      
      try {
        let url = global.API("ryhar", "/anime/wganime-download", { url: text }, "apikey")
        let data = await fetchData(url)
        if (!data || !data.success) return m.reply(data?.message || "Link download tidak ditemukan")
        
        let { title, iframe, downloads } = data.data
        let currentRes = "Unknown"
        let list = downloads.map((v, i) => {
          let resMatch = v.url.match(/(mkv\d{3,4}p|\d{3,4}p)/i)
          if (resMatch) currentRes = resMatch[1].toLowerCase()
          return [`${usedPrefix}wganime-getlink ${v.url}`, (i + 1).toString(), `${v.title} (${currentRes})`]
        })
        
        await conn.textList(m.chat, `*${title}*\n\nSilahkan pilih link video yang ingin kamu akses!`, false, list, m)
      } catch (e) {
        console.error("Error WGAnime download:", e)
        return m.reply("Terjadi kesalahan saat mengambil link download.")
      }
      break
    }
    case "wganime-getlink": {
      if (!text) return m.reply("Link tidak ditemukan!")
      return m.reply(text)
    }
    default: {
      if (!text) return m.reply(`Masukan nama Anime! \n\nContoh : \n${usedPrefix + command} naruto`)
      
      try {
        let url = global.API("ryhar", "/anime/wganime-search", { query: text }, "apikey")
        let data = await fetchData(url)
        if (!data || !data.success) return m.reply(data?.message || "Pencarian gagal.")
        
        let result = data.data
        if (result.length == 0) return m.reply(`Tidak dapat menemukan query *${text}*`)
        
        let list = result.map((v, i) => {
          return [`${usedPrefix}wganime-detail ${v.url}`, (i + 1).toString(), `${v.title}`]
        })
        
        await conn.textList(m.chat, `Terdapat *${result.length} Result* \nSilahkan pilih anime yang kamu cari..`, false, list, m)
      } catch (e) {
        console.error("Error WGAnime search:", e)
        return m.reply("Terjadi kesalahan saat mencari anime.")
      }
    }
  }
}

handler.help = ["wganime"]
handler.tags = ["anime"]
handler.command = /^(wganime(-detail|-download|-getlink)?)$/i

export default handler
