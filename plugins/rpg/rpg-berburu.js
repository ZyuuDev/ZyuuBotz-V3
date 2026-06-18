import { msToDuration, scaleReward } from "../../lib/func.js"
import fs from "fs"

let handler = async (m, { senderKey, conn }) => {
  let __timers = new Date() - global.db.data.users[senderKey].lastmisi
  let _timers = 3600000 - __timers
  let timers = msToDuration(_timers)

  let user = global.db.data.users[senderKey]
  let id = senderKey
  let kerja = "berburu"
  conn.misi = conn.misi ? conn.misi : {}
  if (id in conn.misi) return conn.reply(m.chat, `Selesaikan misi ${conn.misi[id][0]} terlebih dahulu`, m)
  if (new Date() - user.lastmisi > 3600000) {
    let hewan1 = scaleReward(Math.floor(Math.random() * 10), user.level)
    let hewan2 = scaleReward(Math.floor(Math.random() * 10), user.level)
    let hewan3 = scaleReward(Math.floor(Math.random() * 10), user.level)
    let hewan4 = scaleReward(Math.floor(Math.random() * 10), user.level)
    let hewan5 = scaleReward(Math.floor(Math.random() * 10), user.level)
    let hewan6 = scaleReward(Math.floor(Math.random() * 10), user.level)
    let hewan7 = scaleReward(Math.floor(Math.random() * 10), user.level)
    let hewan8 = scaleReward(Math.floor(Math.random() * 10), user.level)
    let hewan9 = scaleReward(Math.floor(Math.random() * 10), user.level)
    let hewan10 = scaleReward(Math.floor(Math.random() * 10), user.level)
    let hewan11 = scaleReward(Math.floor(Math.random() * 10), user.level)
    let hewan12 = scaleReward(Math.floor(Math.random() * 10), user.level)

    let hsl = `🕸 *Hasil buruan ${await conn.getName(senderKey)}*
        ${
          hewan1
            ? `
🐂 Banteng: ${hewan1}`
            : ""
        } ${
          hewan2
            ? `
🐅 Harimau: ${hewan2}`
            : ""
        } ${
          hewan3
            ? `
🐘 Gajah: ${hewan3}`
            : ""
        } ${
          hewan4
            ? `
🐐 Kambing: ${hewan4}`
            : ""
        } ${
          hewan5
            ? `
🐼 Panda: ${hewan5}`
            : ""
        } ${
          hewan6
            ? `
🐊 Buaya: ${hewan6}`
            : ""
        } ${
          hewan7
            ? `
🐃 Kerbau: ${hewan7}`
            : ""
        } ${
          hewan8
            ? `
🐮 Sapi: ${hewan8}`
            : ""
        } ${
          hewan9
            ? `
🐒 Monyet: ${hewan9}`
            : ""
        } ${
          hewan10
            ? `
🐗 Babi Hutan: ${hewan10}`
            : ""
        } ${
          hewan11
            ? `
🐖 Babi: ${hewan11}`
            : ""
        } ${
          hewan12
            ? `
🐓 Ayam: ${hewan12}`
            : ""
        }
`.trim()

    user.banteng += hewan1
    user.harimau += hewan2
    user.gajah += hewan3
    user.kambing += hewan4
    user.panda += hewan5
    user.buaya += hewan6
    user.kerbau += hewan7
    user.sapi += hewan8
    user.monyet += hewan9
    user.babihutan += hewan10
    user.babi += hewan11
    user.ayam += hewan12

    setTimeout(() => {
      m.reply("Mulai berburu...")
    }, 0)

    conn.misi[id] = [
      kerja,
      setTimeout(() => {
        delete conn.misi[id]
      }, 20000),
    ]

    setTimeout(() => {
      conn.adReply(m.chat, hsl, "B E R B U R U", "", fs.readFileSync("./media/rpg_berburu.jpg"), global.config.website, m)
    }, 20000)

    user.lastmisi = new Date() * 1
  } else m.reply(`Silahkan menunggu selama ${timers}, untuk bisa ${kerja} kembali`)
}
handler.help = ["berburu"]
handler.tags = ["rpg"]
handler.command = /^(berburu)$/i
handler.register = true
handler.group = true
handler.rpg = true
handler.level = 10
handler.energy = 5
export default handler
