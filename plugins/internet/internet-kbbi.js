import { fetchData } from "../../lib/func.js"

let handler = async (m, { text, usedPrefix, command }) => {
  if (!text) return m.reply("Masukkan kata yang ingin dicari!\n\nContoh: " + usedPrefix + command + " kucing")
  const { data } = await fetchData(global.API("ryhar", "/internet/kbbi", { kata: text }, "apikey"))
  if (!data || data.length === 0) return m.reply(`Kata "${text}" tidak ditemukan dalam Kamus Besar Bahasa Indonesia.`)
  let hasil = `🔎 Hasil pencarian untuk kata: *${text}*\n\n`
  data.forEach((v) => {
    hasil += `*${v.w.replace(/<[^>]*>/g, "")}*\n${v.d.join("\n")}\n\n`
  })
  m.reply(hasil)
}
handler.help = ["kbbi"]
handler.tags = ["internet"]
handler.command = /^kbbi$/i

export default handler
