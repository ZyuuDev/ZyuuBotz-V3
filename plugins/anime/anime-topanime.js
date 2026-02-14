import { fetchData } from "../../lib/func.js"

let handler = async (m, { text }) => {
  if (!types.includes(text)) return m.reply(`Type tidak valid, mohon salah satu dari: ${types.join(", ")}`)

  const { data } = await fetchData(global.API("ryhar", "/anime/anime-top", { type: text }, "apikey"))

  if (!data || data.length === 0) return m.reply("Data tidak ditemukan")

  let caption = data
    .map((v) => {
      return `
_*${v.rank}. ${v.title}*_
• Rating : ${v.rating}
• ${v.info}
`.trim()
    })
    .join("\n\n")
  m.reply("_*Top Anime Menurut MyAnimeList*_\n\n" + caption)
}
handler.help = ["topanime"]
handler.tags = ["anime"]
handler.command = /^(topanime)$/i

export default handler

const types = ["upcoming", "tv", "movie", "ova", "ona", "special", "bypopularity", "favorite"]
