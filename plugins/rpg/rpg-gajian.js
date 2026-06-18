import { scaleReward } from "../../lib/func.js"
import fs from "fs"

let handler = async (m, { senderKey, conn }) => {
  let LastClaim = global.db.data.users[senderKey].lastclaim
  let cdm = `${MeNit(new Date() - LastClaim)}`
  let cds = `${DeTik(new Date() - LastClaim)}`
  let cd1 = Math.ceil(44 - cdm)
  let cd2 = Math.ceil(59 - cds)
  if (new Date() - global.db.data.users[senderKey].lastclaim > 2700000) {
    global.db.data.users[senderKey].money += scaleReward(50000, global.db.data.users[senderKey].level)
    global.db.data.users[senderKey].exp += scaleReward(100, global.db.data.users[senderKey].level)
    conn.adReply(m.chat, "Nih gaji lu +Rp" + scaleReward(50000, global.db.data.users[senderKey].level).toLocaleString("id-ID"), "G A J I A N", "", fs.readFileSync("./media/rpg_work.jpg"), global.config.website, m)
    global.db.data.users[senderKey].lastclaim = new Date() * 1
  } else return m.reply(`Lu udah ambil jatah hari ini.\n\nTunggu ${cd1} Menit ${cd2} Detik!`)
}
handler.help = ["gajian"]
handler.tags = ["rpg"]
handler.command = /^(gaji|gajian)$/i
handler.register = true
handler.group = true
handler.rpg = true
export default handler

function JaM(ms) {
  let h = isNaN(ms) ? "60" : Math.floor(ms / 3600000) % 60
  return [h].map((v) => v.toString().padStart(2, 0)).join(":")
}

function MeNit(ms) {
  let m = isNaN(ms) ? "60" : Math.floor(ms / 60000) % 60
  return [m].map((v) => v.toString().padStart(2, 0)).join(":")
}

function DeTik(ms) {
  let s = isNaN(ms) ? "60" : Math.floor(ms / 1000) % 60
  return [s].map((v) => v.toString().padStart(2, 0)).join(":")
}
