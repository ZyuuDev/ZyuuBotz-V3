import fs from "fs"
import { msToTime } from "../../lib/func.js"

let handler = async (m, { conn, senderKey }) => {
  let user = global.db.data.users
  if (user[senderKey].pacar == "") return m.reply("Kamu tidak memiliki pacar")
  let date = msToTime(user[senderKey].pacaranTime)
  let caption = `Kamu sudah perpacaran dengan ${await conn.tagUser(user[senderKey].pacar)} sejak *${date}*`
  const image = fs.readFileSync("./media/pacaran.jpg")
  await conn.adReply(m.chat, caption, "P a c a r a n", "", image, global.config.watermark, m)
}
handler.help = ["pacar"]
handler.tags = ["fun"]
handler.command = /^(pacar)$/i
export default handler
