import { toPDFv2 } from "../../lib/converter.js"
import axios from "axios"
import { fetchData } from "../../lib/func.js"

const handler = async (m, { conn, usedPrefix, command, text }) => {
  try {
    await conn.loading(m, conn)
    switch (command) {
      case "komiku":
        {
          if (!text) return m.reply(`Masukan nama komik yang kamu cari! \n\nContoh: \n${usedPrefix + command} solo leveling`)
          const response = await fetchData(global.API("ryhar", "/internet/komiku", { query: text }, "apikey"))
          const result = response.data
          if (result.length == 0) return m.reply(`Tidak dapat menemukan *${text}*`)
          const list = result.map((v, i) => {
            return [`${usedPrefix}komiku-detail ${v.link}`, (i + 1).toString(), `${v.title} \nKategori : ${v.kategori} \nDi Update Pada ${v.update}`]
          })
          await conn.textList(m.chat, `Terdapat *${result.length} Komik*`, false, list, m)
        }
        break
      case "komiku-detail":
        {
          const response = await fetchData(global.API("ryhar", "/internet/komiku-detail", { url: text }, "apikey"))
          const result = response.data
          if (!result.judul_komik) return m.reply("Link tidak valid!")
          const caption = `
Title : ${result.judul_komik}
Jenis : ${result.jenis_komik}
Cerita : ${result.konsep_cerita}
Pengarang : ${result.pengarang}
Status : ${result.status}
Genre : ${result.genres.join(", ")}
Cara Baca : ${result.cara_baca}
`.trim()
          const list = result.chapters.map((v, i) => {
            return [`${usedPrefix}komiku-chapter ${v.url}|${v.title}`, (i + 1).toString(), `${v.title} \nDi Upload Pada ${v.date}`]
          })
          await conn.textList(m.chat, caption, result.thumbnail, list, m)
        }
        break
      case "komiku-chapter":
        {
          const [link, title] = text.split("|")
          const response = await fetchData(global.API("ryhar", "/internet/komiku-chapter", { url: link }, "apikey"))
          const result = response.data
          if (result.length == 0) return m.reply("Link tidak valid!")
          const imagepdf = await toPDFv2(result, conn, { margin: 10, orientation: "portrait", format: "a4" })
          await conn.sendFile(m.chat, imagepdf, title, "", m)
        }
        break
      default:
    }
  } finally {
    await conn.loading(m, conn, true)
  }
}
handler.help = ["komiku"]
handler.tags = ["anime"]
handler.command = /^(komiku(-detail|-chapter)?)$/i
handler.limit = true
export default handler
