import { toRupiah } from "../../lib/func.js"
import { hargaPasar as hargaIkan } from "./rpg-pasar.js"

let handler = async (m, { senderKey, conn }) => {
  let user = global.db.data.users[senderKey]

  let totalIkan = (user.kepiting || 0) + (user.lobster || 0) + (user.udang || 0) + (user.cumi || 0) + (user.gurita || 0) + (user.buntal || 0) + (user.dory || 0) + (user.orca || 0) + (user.lumba || 0) + (user.paus || 0) + (user.hiu || 0)

  let valuasiIkan = (user.kepiting || 0) * hargaIkan.kepiting + (user.lobster || 0) * hargaIkan.lobster + (user.udang || 0) * hargaIkan.udang + (user.cumi || 0) * hargaIkan.cumi + (user.gurita || 0) * hargaIkan.gurita + (user.buntal || 0) * hargaIkan.buntal + (user.dory || 0) * hargaIkan.dory + (user.orca || 0) * hargaIkan.orca + (user.lumba || 0) * hargaIkan.lumba + (user.paus || 0) * hargaIkan.paus + (user.hiu || 0) * hargaIkan.hiu

  let past = `╭━━━━「 *BIO* 」   
┊ *💌 Name :* ${await conn.getName(senderKey)}
┊ *📊 Level :* ${toRupiah(user.level)}
┊ *✨ Exp :* ${toRupiah(user.exp)}
╰═┅═━––––––─ׄ✧

╭━━━━「 *ISI KOLAM* 」
┊🦀 Kepiting: ${toRupiah(user.kepiting || 0)}
┊🦞 Lobster: ${toRupiah(user.lobster || 0)}
┊🦐 Udang: ${toRupiah(user.udang || 0)}
┊🦑 Cumi: ${toRupiah(user.cumi || 0)}
┊🐙 Gurita: ${toRupiah(user.gurita || 0)}
┊🐡 Buntal: ${toRupiah(user.buntal || 0)}
┊🐠 Dory: ${toRupiah(user.dory || 0)}
┊🐳 Orca: ${toRupiah(user.orca || 0)}
┊🐬 Lumba: ${toRupiah(user.lumba || 0)}
┊🐋 Paus: ${toRupiah(user.paus || 0)}
┊🦈 Hiu: ${toRupiah(user.hiu || 0)}
╰═┅═━––––––─ׄ✧
🎏 Total Ikan: *${toRupiah(totalIkan)}* Ekor
💸 Valuasi Market: *${toRupiah(valuasiIkan)}* Money
_Ketik .sell <ikan> <jumlah> untuk panen._`
  m.reply(past)
}
handler.help = ["kolam"]
handler.tags = ["rpg"]
handler.command = /^(kotak(ikan)?|kolam(ikan)?)$/i
handler.register = true
handler.group = true
handler.rpg = true
export default handler
