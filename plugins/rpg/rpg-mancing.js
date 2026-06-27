import { msToDuration, scaleReward, toRupiah } from "../../lib/func.js"
import { getCooldown } from "../../lib/rpgCooldown.js"
import fs from "fs"

let handler = async (m, { senderKey, conn, usedPrefix }) => {
  let user = global.db.data.users[senderKey]
  const cooldown = getCooldown(600000, user) // 10 menit mancing
  let timePassed = new Date() - (user.lastmancing || 0)

  if (user.umpan == 0) return m.reply("Kamu membutuhkan Cacing Umpan 🪱 untuk memancing! Beli di shop.")
  if (user.fishingrod == 0) return m.reply("Tangan kosong? Kamu harus punya Joran Pancing 🎣 dulu bang.")
  if (timePassed < cooldown) return m.reply(`Lengan lu masih pegal narik joran. Tunggu ${msToDuration(cooldown - timePassed)} lagi.`)

  let ikanTypes = ["kepiting", "lobster", "udang", "cumi", "gurita", "buntal", "dory", "orca", "lumba", "paus", "hiu"]
  let tangkapan = {}

  for (let ikan of ikanTypes) {
    if (Math.random() < 0.3) {
      tangkapan[ikan] = scaleReward(Math.floor(Math.random() * 5) + 1, user.level)
      user[ikan] = (user[ikan] || 0) + tangkapan[ikan]
    }
  }

  let eventMsg = "🎣 *TARIIIIKKK TERUSS!!* Umpanmu dimakan gerombolan ikan!"
  let r = Math.random()

  // Rare drops mechanics
  let rareMsg = ""
  if (r < 0.0005) {
    // 0.05%
    user.kraken = (user.kraken || 0) + 1
    rareMsg = "\n\n🌊 *TSUNAMI LOKAL!!* Sumpah demi apapun lo berhasil narik *KRAKEN (Legenda Laut)* 😱 Jual ke pasar sultan!"
    eventMsg = ""
  } else if (r < 0.005) {
    // 0.5%
    user.megalodon = (user.megalodon || 0) + 1
    rareMsg = "\n\n🦈 *MONSTER PURBA!!* Ya Tuhan umpan lo ditarik *Megalodon*! Pancingan almost patah, tapi lo sukses dapet 1 😱"
    eventMsg = ""
  } else if (r < 0.02) {
    // 2%
    user.hiuputih = (user.hiuputih || 0) + 1
    rareMsg = "\n\n🌟 *SUPER LANGKA!* Lo nangkep peliharaan dewa laut *Hiu Putih*. Mantep abis!"
    eventMsg = ""
  } else if (r > 0.8 && r < 0.85) {
    eventMsg = "🍃 *LAH NYANGKUT!* Joranmu sangkut ke tumpukan sampah plastik."
    user.plastik = (user.plastik || 0) + 10
    user.botol = (user.botol || 0) + 5
  } else if (r > 0.95) {
    eventMsg = "🔱 *HARTA KARUN BAWAH LAUT!* Lo mancing peti harta karun bocor. Hoki +2 Diamond!"
    user.diamond = (user.diamond || 0) + 2
  }

  let mapEmoji = { kepiting: "🦀", lobster: "🦞", udang: "🦐", cumi: "🦑", gurita: "🐙", buntal: "🐡", dory: "🐠", orca: "🐳", lumba: "🐬", paus: "🐋", hiu: "🦈" }

  let hslText = ""
  for (let [k, v] of Object.entries(tangkapan)) {
    hslText += `\n${mapEmoji[k]} ${k.charAt(0).toUpperCase() + k.slice(1)}: ${v}`
  }
  if (hslText === "") hslText = "\nBoncos bandar! Ga dapet ikan satupun wkwkwk."

  user.fishingroddurability -= 5
  user.umpan -= 1
  user.lastmancing = new Date() * 1

  let fullMsg = `${eventMsg}${rareMsg}\n\n*📮 Hasil Tangkapan Mu:${hslText}*`
  conn.adReply(m.chat, fullMsg, "M A N C I N G", "", fs.readFileSync("./media/rpg_fishing.jpg"), global.config.website, m)
}
handler.help = ["mancing"]
handler.tags = ["rpg"]
handler.command = /^(mancing|fishing|memancing)$/i
handler.register = true
handler.group = true
handler.rpg = true
handler.energy = 5
export default handler
