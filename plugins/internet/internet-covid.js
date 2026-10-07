import fetch from "node-fetch"
import { toRupiah, msToTime } from "../../lib/func.js"

let handler = async (m, { text, usedPrefix, command }) => {
  if (!text) return m.reply(`Masukan Nama Negara!\n\nContoh :\n${usedPrefix + command} indonesia`)
  let res = await fetch(`https://disease.sh/v3/covid-19/countries/${encodeURIComponent(text)}`)
  let json = await res.json()
  if (!json.cases) return m.reply("Negara tidak ditemukan!")
  m.reply(
    `
🌏 Negara : ${json.country}
✅ Terkonfirmasi : ${toRupiah(json.cases)}
📉 Sembuh : ${toRupiah(json.recovered)}
☠️ Meninggal : ${toRupiah(json.deaths)}
💌 Update Info : ${msToTime(json.updated)}
`.trim(),
  )
}
handler.help = ["covid"]
handler.tags = ["internet"]
handler.command = /^(corona|covid|covid19)$/i
export default handler