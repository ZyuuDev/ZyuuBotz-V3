import { fetchData } from "../../lib/func.js"

let handler = async (m, { text }) => {
  if (!types.includes(text)) return m.reply(`Type tidak valid, mohon salah satu dari: ${types.join(", ")}`)

  const { data } = await fetchData(global.API("ryhar", "/anime/manga-top", { type: text }, "apikey"))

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
  m.reply("_*Top Manga Menurut MyAnimeList*_\n\n" + caption)
}
handler.help = ["topmanga"]
handler.tags = ["anime"]
handler.command = /^(topmanga)$/i

export default handler

const types = ["manga", "oneshots", "doujin", "lightnovels", "novels", "manhwa", "manhua", "bypopularity", "favorite"]
