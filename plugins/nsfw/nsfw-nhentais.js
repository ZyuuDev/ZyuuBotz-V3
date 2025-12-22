import axios from "axios"
import fs from "fs"
import { wish } from "../../lib/autoScedule.js"

const handler = async (m, { senderKey, conn, usedPrefix, command, text }) => {
  try {
    if (!text) return m.reply(`Masukan query! \n\nContoh: \n${usedPrefix + command} asuna`)
    await conn.loading(m, conn)
    const user = global.db.data.users[senderKey]
    const name = user.registered ? user.name : await conn.getName(senderKey)
    const hwaifu = JSON.parse(fs.readFileSync("./json/hwaifu.json", "utf-8"))

    const { data } = await axios.get(global.API("ryhar", "/api/nsfw/nhentai-search", { query: text }, "apikey"))
    const { result } = data
    const list = result.map((v, i) => {
      return [`${usedPrefix}nhentai ${v.code}`, (i + 1).toString(), `${v.title}`]
    })
    await conn.textList(m.chat, `Terdapat *${result.length} Result* \nSilahkan pilih Judul dibawah untuk langsung Mendownload PDF`, false, list, m, {
      contextInfo: {
        externalAdReply: {
          showAdAttribution: false,
          mediaType: 1,
          title: `Halo ${name}, ${wish()}`,
          body: global.config.watermark,
          thumbnail: fs.readFileSync("./media/nsfw.jpg"),
          renderLargerThumbnail: true,
          mediaUrl: hwaifu.getRandom(),
          sourceUrl: global.config.website,
        },
      },
    })
  } catch {
    m.reply(`Tidak dapat menemukan query *${text}*`)
  } finally {
    await conn.loading(m, conn, true)
  }
}
handler.help = ["nhentais"]
handler.tags = ["nsfw", "premium"]
handler.command = /^(nhentai(s|search))$/i
handler.premium = true
handler.nsfw = true
handler.age = 18
export default handler
