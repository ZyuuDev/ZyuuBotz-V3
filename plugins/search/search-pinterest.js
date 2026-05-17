import { fetchData } from "../../lib/func.js"

const PINTEREST_COUNT = 100

let handler = async (m, { conn, command, usedPrefix, text }) => {
  try {
    let isHentai = isHent.exec(text)
    if (!text) {
      return m.reply(`Masukan Query! \n\nContoh : \n${usedPrefix + command} Hu Tao`)
    }
    if (isHentai) {
      return m.reply("Jangan Mencari Hal Aneh!, Ketahuan Owner Bakal Di Banned")
    }
    await conn.loading(m, conn)
    if (/http(s)?:\/\/i.pinimg.com/i.test(text)) {
      await conn.sendMessage(m.chat, { image: { url: text }, caption: "Nih Kak" }, { quoted: m })
    } else {
      const url = global.API("ryhar", "/internet/pinterest", { query: text, count: PINTEREST_COUNT }, "apikey")
      const { data } = await fetchData(url)
      if (!data || data.length === 0) {
        return m.reply(`Tidak dapat menemukan *${text}*`)
      }
      let res = data[Math.floor(Math.random() * data.length)]
      await conn.sendMessage(m.chat, { image: { url: res.image }, caption: `*${res.title || "Untitled"}*\nBy ${res.pinner.full_name}\n${res.description}`.trim() }, { quoted: m })
    }
  } catch (e) {
    console.error(e)
    m.reply(`Tidak dapat menemukan *${text}*`)
  } finally {
    await conn.loading(m, conn, true)
  }
}

handler.help = ["pinterest"]
handler.tags = ["search"]
handler.command = /^(pin(terest)?)$/i
handler.limit = true
export default handler

let isHent = /vicidior|kimi|babat|ceker|toket|tobrut|sepon(g|k)?|desah|xnxx|khalifah|sexy|bikini|bugil|r34|xx(x)?|sex|porno|tete|payudara|penis|montok|ngocok|oppai|naked|bikini|sex(y|i)|boha(y|i)|tetek|titi(t)?|hent(ai|ao)?|animeh|puss(y|i)|dick|xnxx|kontol|colmek|coli|cum|hot|meme(k|g)|neocoil(l)?|yamete|kimochi|boke(p)?|nsfw|rule34|telanjang|crot|peju/i
