import { fetchData } from "../../lib/func.js"

const handler = async (m, { conn, text, usedPrefix, command }) => {
  try {
    if (!text) return m.reply(`Masukan Nama Character! \n\nContoh : \n${usedPrefix + command} Elaina`)
    await conn.loading(m, conn)

    const { data } = await fetchData(global.API("ryhar", "/anime/character", { query: text }, "apikey"))

    const caption = `
Name : ${data.name}

${data.detail.replace(">", "").trim()}

Anime :
${data.animeography.map((v) => `• ${v.name} ( ${v.status} )`).join("\n")}

Manga :
${data.mangaography.map((v) => `• ${v.name} ( ${v.status} )`).join("\n")}

Voice Actor : 
${data.voice_actor.map((v) => `• ${v.name} ( ${v.origin} )`).join("\n")}
`.trim()

    await conn.sendFile(m.chat, data.image, false, caption, m)
  } finally {
    await conn.loading(m, conn, true)
  }
}
handler.help = ["character"]
handler.tags = ["anime"]
handler.command = /^(chara(cter)?)$/i
handler.limit = true

export default handler
