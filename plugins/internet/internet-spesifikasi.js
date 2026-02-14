import { fetchData } from "../../lib/func.js"

let handler = async (m, { conn, text, command, usedPrefix }) => {
  switch (command) {
    case "spesifikasi":
      {
        if (!text) return m.reply(`Masukan Nama Smartphone!\n\nContoh:\n${usedPrefix + command} Redmi Note 9 Pro`)

        try {
          await conn.loading(m, conn)

          const { data } = await fetchData(global.API("ryhar", "/internet/carisinyal-search", { query: text }, "apikey"))

          if (!data || data.length == 0) return m.reply(`Tidak dapat menemukan Smartphone *${text}* silahkan coba lagi dengan Smartphone yang berbeda`)

          const list = data.map((v, i) => {
            return [`${usedPrefix + command} ${v.link}`, (i + 1).toString(), `*${v.title}* \nHarga : ${v.price}`]
          })

          await conn.textList(m.chat, `Terdapat *${data.length} Smartphone*`, data[0].image, list, m)
        } finally {
          await conn.loading(m, conn, true)
        }
      }
      break

    case "spesifikasi-detail":
      {
        if (!text) return m.reply(`Masukan Link Smartphone!\n\nContoh:\n${usedPrefix + command} https://carisinyal.com/hp/samsung-galaxy-s25/`)

        try {
          await conn.loading(m, conn)

          const { data } = await fetchData(global.API("ryhar", "/internet/carisinyal-search", { query: text }, "apikey"))

          if (!data) return m.reply(`Tidak dapat menemukan Smartphone *${text}* silahkan coba lagi dengan Smartphone yang berbeda`)

          let caption = "S P E S I F I K A S I\n\n"
          caption += `*Unggulan :*\n`
          data.unggulan.forEach((v, i) => {
            caption += `${i + 1}. ${v}\n`
          })

          caption += `\n*Fitur :*\n`
          data.fitur.forEach((v, i) => {
            caption += `${i + 1}. ${v.name} : ${v.fitur}\n`
          })

          await conn.sendFile(m.chat, data.image, null, caption, m)
        } finally {
          await conn.loading(m, conn, true)
        }
      }
      break
  }
}
handler.help = ["spesifikasi"]
handler.tags = ["internet"]
handler.command = /^spesifikasi(-detail)?$/i

export default handler
