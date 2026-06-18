import { msToDuration, scaleReward } from "../../lib/func.js"
import { getCooldown } from "../../lib/rpgCooldown.js"
import fs from "fs"

let handler = async (m, { senderKey, conn, usedPrefix }) => {
  let user = global.db.data.users[senderKey]
  const cooldown = getCooldown(3600000, user)
  let __timers = new Date() - user.lastmisi
  let _timers = cooldown - __timers
  let timers = msToDuration(_timers)

  let id = senderKey
  let kerja = "memancing"
  conn.misi = conn.misi ? conn.misi : {}
  if (id in conn.misi) return conn.reply(m.chat, `Selesaikan misi ${conn.misi[id][0]} terlebih dahulu`, m)
  if (user.umpan == 0) return m.reply("Kamu membutuhkan umpan 🪱 untuk uemancing!")
  if (user.fishingrod == 0) return m.reply("Kamu harus mempunyai Fishingrod 🎣 terlebih dahulu jika ingin memancing")
  if (new Date() - user.lastmisi > cooldown) {
    let ikan1 = scaleReward(Math.floor(Math.random() * 5), user.level)
    let ikan2 = scaleReward(Math.floor(Math.random() * 5), user.level)
    let ikan3 = scaleReward(Math.floor(Math.random() * 5), user.level)
    let ikan4 = scaleReward(Math.floor(Math.random() * 5), user.level)
    let ikan5 = scaleReward(Math.floor(Math.random() * 5), user.level)
    let ikan6 = scaleReward(Math.floor(Math.random() * 5), user.level)
    let ikan7 = scaleReward(Math.floor(Math.random() * 5), user.level)
    let ikan8 = scaleReward(Math.floor(Math.random() * 5), user.level)
    let ikan9 = scaleReward(Math.floor(Math.random() * 5), user.level)
    let ikan10 = scaleReward(Math.floor(Math.random() * 5), user.level)
    let ikan11 = scaleReward(Math.floor(Math.random() * 5), user.level)

    let hsl = `
*📮 Hasil tangkapan Mu*
${
  ikan1
    ? `
🦀 Kepiting: ${ikan1}`
    : ""
} ${
      ikan2
        ? `
🦞 Lobster: ${ikan2}`
        : ""
    } ${
      ikan3
        ? `
🦐 Udang: ${ikan3}`
        : ""
    } ${
      ikan4
        ? `
🦑 Cumi: ${ikan4}`
        : ""
    } ${
      ikan5
        ? `
🐙 Gurita: ${ikan5}`
        : ""
    } ${
      ikan6
        ? `
🐡 Buntal: ${ikan6}`
        : ""
    } ${
      ikan7
        ? `
🐠 Dory: ${ikan7}`
        : ""
    } ${
      ikan8
        ? `
🐳 Orca: ${ikan8}`
        : ""
    } ${
      ikan9
        ? `
🐬 Lumba: ${ikan9}`
        : ""
    } ${
      ikan10
        ? `
🐋 Paus: ${ikan10}`
        : ""
    } ${
      ikan11
        ? `
🦈 Hiu: ${ikan11}`
        : ""
    }
`.trim()

    user.kepiting += ikan1
    user.lobster += ikan2
    user.udang += ikan3
    user.cumi += ikan4
    user.gurita += ikan5
    user.buntal += ikan6
    user.dory += ikan7
    user.orca += ikan8
    user.lumba += ikan9
    user.paus += ikan10
    user.hiu += ikan11
    user.fishingroddurability -= 10
    user.umpan -= 1

    setTimeout(() => {
      m.reply("🎣 Mulai memancing...")
    }, 0)

    conn.misi[id] = [
      kerja,
      setTimeout(() => {
        delete conn.misi[id]
      }, 20000),
    ]

    setTimeout(() => {
      conn.adReply(m.chat, hsl, "M A N C I N G", "", fs.readFileSync("./media/rpg_fishing.jpg"), global.config.website, m)
    }, 20000)

    user.lastmisi = new Date() * 1
  } else m.reply(`Silahkan menunggu selama ${timers}, untuk bisa ${kerja} kembali`)
}
handler.help = ["mancing"]
handler.tags = ["rpg"]
handler.command = /^(mancing|fishing|memancing)$/i
handler.register = true
handler.group = true
handler.rpg = true
handler.level = 10
handler.energy = 5
export default handler
