import { fetchData } from "../../lib/func.js"

let handler = async (m, { conn, command, usedPrefix, text }) => {
  switch (command) {
    case "sfile": {
      if (!text) return m.reply(`Masukan nama aplikasi! \n\nContoh : \n${usedPrefix + command} minecraft`)
      try {
        await conn.loading(m, conn)

        const { data } = await fetchData(global.API("ryhar", "/downloader/sfile-search", { query: text }, "apikey"))

        if (!data || data.length == 0) return m.reply("Tidak dapat menemukan aplikasi!")

        const list = data.map((v, i) => {
          return [`${usedPrefix}sfile-download ${v.link}`, (i + 1).toString(), `${v.title.split("\n")[0].trim()}\nSize: ${v.size}`]
        })

        await conn.textList(m.chat, `Terdapat *${data.length} Hasil* \nSilahkan pilih salah satu!`, false, list, m)
      } finally {
        await conn.loading(m, conn, true)
      }
      break
    }
    case "sfile-download": {
      if (!text) return m.reply(`Masukan link aplikasi! \n\nContoh : \n${usedPrefix + command} https://sfile.co/iwZc2u0vXlM`)

      try {
        await conn.loading(m, conn)

        const { data } = await fetchData(global.API("ryhar", "/downloader/sfile-download", { query: text }, "apikey"))

        if (!data) return m.reply("Tidak dapat menemukan aplikasi!")

        await m.reply(`
*Filename :* ${data.filename}
*Mimetype :* ${data.mimetype}
*Size :* ${data.filesize}

_File sedang di download..._
				`)

        await conn.sendFile(m.chat, data.download, data.filename, "", m)
      } finally {
        await conn.loading(m, conn, true)
      }
      break
    }
  }
}
handler.help = ["sfile"]
handler.tags = ["downloader"]
handler.command = /^(sfile(-download)?)$/i
handler.limit = true
export default handler
