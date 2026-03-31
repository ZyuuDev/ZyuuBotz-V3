import { tts } from "../../lib/scrape.js"
import { toPtt } from "../../lib/converter.js"

const defaultLang = "id"

let handler = async (m, { conn, args, usedPrefix, command }) => {
  let lang = args[0]
  let text = args.slice(1).join(" ")

  if ((args[0] || "").length !== 2) {
    lang = defaultLang
    text = args.join(" ")
  }

  if (!text && m.quoted?.text) text = m.quoted.text
  let res

  try {
    res = await tts(text, lang)
  } catch (e) {
    m.reply(e + "")
    text = args.join(" ")
    if (!text) return m.reply(`Masukan teks!\n\nContoh:\n${usedPrefix + command} en Hello World`)
    res = await tts(text, defaultLang)
  } finally {
    if (res) {
      let ptt = await toPtt(res.data)
      await conn.sendMessage(m.chat, { audio: ptt.data, mimetype: "audio/ogg; codecs=opus", ptt: true }, { quoted: m })
    }
  }
}
handler.help = ["vn"]
handler.tags = ["tools"]
handler.command = /^vn|tts$/i
handler.limit = true

export default handler
