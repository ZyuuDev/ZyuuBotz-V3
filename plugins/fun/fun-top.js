let handler = async (m, { groupMetadata, command, usedPrefix, text }) => {
  if (!text)
    return m.reply(`Contoh:
    ${usedPrefix + command} pengcoli`)
  let user = db.data.users
  let ps = groupMetadata.participants.map((v) => v.id)
  let a = ps.getRandom()
  let b = ps.getRandom()
  let c = ps.getRandom()
  let d = ps.getRandom()
  let e = ps.getRandom()
  let f = ps.getRandom()
  let g = ps.getRandom()
  let h = ps.getRandom()
  let i = ps.getRandom()
  let j = ps.getRandom()
  let k = Math.floor(Math.random() * 70)
  let x = `${pickRandom(["😨", "😅", "😂", "😳", "😎", "🥵", "😱", "🐦", "🙄", "🐤", "🗿", "🐦", "🤨", "🥴", "😐", "👆", "😔", "👀", "👎"])}`
  let l = Math.floor(Math.random() * x.length)
  let top = `*${x} Top 10 ${text} ${x}*

*1. ${await conn.getName(a)}*
*2. ${await conn.getName(b)}*
*3. ${await conn.getName(c)}*
*4. ${await conn.getName(d)}*
*5. ${await conn.getName(e)}*
*6. ${await conn.getName(f)}*
*7. ${await conn.getName(g)}*
*8. ${await conn.getName(h)}*
*9. ${await conn.getName(i)}*
*10. ${await conn.getName(j)}*
`.trim()
  m.reply(top)
}
handler.help = ["top"]
handler.tags = ["fun"]
handler.command = /^top$/i
handler.group = true
export default handler

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)]
}
