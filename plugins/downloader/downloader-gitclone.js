import fetch from 'node-fetch'
const regex = /(?:https|git)(?::\/\/|@)github\.com[\/:]([^\/:]+)\/(.+)/i
let handler = async (m, { conn, text, usedPrefix, command }) => {
  try {
    if (!text) return m.reply(`Masukan url github \n\nContoh : \n${usedPrefix + command} https://github.com/DavidModzz/BaileysWaBot`)
    const match = text.match(regex)
    if (!match) return m.reply("URL GitHub tidak valid!")
    await conn.loading(m, conn)
    let [, user, repoRaw] = match
    let repo = repoRaw.replace(/\.git$/, "").replace(/\/$/, "")
    let url = `https://api.github.com/repos/${user}/${repo}/zipball`
    let name = `${repo}.zip`
    await conn.sendFile(m.chat, url, name, null, m)
  } finally {
    await conn.loading(m, conn, true)
  }
}
handler.help = ['gitclone']
handler.tags = ['downloader']
handler.command = /gitclone/i
handler.limit = true
export default handler