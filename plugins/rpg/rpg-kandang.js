import { toRupiah } from "../../lib/func.js"
import { hargaPasar as hargaHewan } from "./rpg-pasar.js"

let handler = async (m, { senderKey, conn, usedPrefix }) => {
  let user = global.db.data.users[senderKey]

  let totalEstimasi = (user.banteng || 0) * hargaHewan.banteng + (user.harimau || 0) * hargaHewan.harimau + (user.gajah || 0) * hargaHewan.gajah + (user.kambing || 0) * hargaHewan.kambing + (user.panda || 0) * hargaHewan.panda + (user.buaya || 0) * hargaHewan.buaya + (user.kerbau || 0) * hargaHewan.kerbau + (user.sapi || 0) * hargaHewan.sapi + (user.monyet || 0) * hargaHewan.monyet + (user.ayam || 0) * hargaHewan.ayam + (user.babi || 0) * hargaHewan.babi + (user.babihutan || 0) * hargaHewan.babihutan

  let caption = `📮 *ISI KANDANG KAMU*
${user.banteng ? `\n🐂 Banteng: ${toRupiah(user.banteng)}` : ""}${user.harimau ? `\n🐅 Harimau: ${toRupiah(user.harimau)}` : ""}${user.gajah ? `\n🐘 Gajah: ${toRupiah(user.gajah)}` : ""}${user.kambing ? `\n🐐 Kambing: ${toRupiah(user.kambing)}` : ""}${user.panda ? `\n🐼 Panda: ${toRupiah(user.panda)}` : ""}${user.buaya ? `\n🐊 Buaya : ${toRupiah(user.buaya)}` : ""}${user.kerbau ? `\n🐃 Kerbau: ${toRupiah(user.kerbau)}` : ""}${user.sapi ? `\n🐮 Sapi: ${toRupiah(user.sapi)}` : ""}${user.monyet ? `\n🐒 Monyet: ${toRupiah(user.monyet)}` : ""}${user.ayam ? `\n🐓 Ayam: ${toRupiah(user.ayam)}` : ""}${user.babi ? `\n🐖 Babi: ${toRupiah(user.babi)}` : ""}${user.babihutan ? `\n🐗 Babi Hutan: ${toRupiah(user.babihutan)}` : ""}

📈 *Kekayaan Hewan:* ${toRupiah(totalEstimasi)} Money
_Gunakan command .sell <hewan> <jumlah>_`.trim()
  m.reply(caption)
}
handler.help = ["kandang"]
handler.tags = ["rpg"]
handler.command = /^(kandang)$/i
handler.register = true
handler.group = true
handler.rpg = true
export default handler
