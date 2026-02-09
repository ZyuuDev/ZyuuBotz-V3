import { plugins } from "../../lib/plugins.js"
import { timeAgo } from "../../lib/func.js"

let handler = async (m, { conn }) => {
  let stats = Object.entries(global.db.data.stats).map(([key, val]) => {
    let name = Array.isArray(plugins[key]?.help) ? plugins[key]?.help?.join(" & ") : plugins[key]?.help || key
    if (/exec/.test(name)) return
    return {
      name,
      ...val,
    }
  })
  stats = stats.sort((a, b) => b.last - a.last)
  let txt = stats.slice(0, 10).map(({ name, total, last }, idx) => {
    if (name.includes("-") && name.endsWith(".js")) name = name.split("-")[1].replace(".js", "")
    return `(${idx + 1})\nCommand : *${name}*\nHit : *${total}x*\nLast Used : *${timeAgo(last)}*`
  }).join`\n\n`
  m.reply(`Dashboard *${conn.user.name}*\n\n${txt}`)
}
handler.help = ["dashboard"]
handler.tags = ["info"]
handler.command = /^dashboard$/i

export default handler
