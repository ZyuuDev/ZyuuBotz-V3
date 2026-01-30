import axios from "axios"
import { fetchData } from "../../lib/func.js"

let handler = async (m) => {
  try {
    const { data } = await fetchData(global.API("ryhar", "/internet/jadwal-bola", {}, "apikey"))
    const result = data

    if (!result.length) {
      return m.reply("❌ Jadwal bola tidak ditemukan.")
    }

    const caption = result
      .map((v) => {
        const matchList = v.matches.map((vv) => `*KickOff :* ${vv.kickOff}\n*Match :* ${vv.match}\n*Competition :* ${vv.competition}\n*Tv :* ${vv.tv}`).join("\n\n")
        return `*${v.title}*\n${matchList}`
      })
      .join("\n\n")

    const teks = `*Jadwal Bola*\n\n${caption}`
    m.reply(teks)
  } catch (e) {
    console.error(e)
    m.reply("⚠️ Gagal mengambil data jadwal bola.")
  }
}

handler.help = ["jadwalbola"]
handler.tags = ["internet"]
handler.command = /^jadwalbola$/i

export default handler
