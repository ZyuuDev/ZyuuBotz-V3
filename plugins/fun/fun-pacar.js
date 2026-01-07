import fs from "fs"

let handler = async (m, { conn, senderKey }) => {
  let user = global.db.data.users
  if (user[senderKey].pacar == "") return m.reply("Kamu tidak memiliki pacar")
  let date = dateTime(user[senderKey].pacaranTime)
  let caption = `Kamu sudah perpacaran dengan ${await conn.tagUser(user[senderKey].pacar)} sejak *${date}*`
  const image = fs.readFileSync("./media/pacaran.jpg")
  await conn.adReply(m.chat, caption, "P a c a r a n", "", image, global.config.watermark, m)
}
handler.help = ["pacar"]
handler.tags = ["fun"]
handler.command = /^(pacar)$/i
export default handler

function dateTime(timestamp) {
  const dateReg = new Date(timestamp)
  const options = { year: "numeric", month: "long", day: "numeric" }
  const formattedDate = dateReg.toLocaleDateString("id-ID", options)
  return formattedDate
}
