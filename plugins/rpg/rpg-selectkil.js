let handler = async (m, { senderKey, conn, usedPrefix, text, command }) => {
  let user = global.db.data.users[senderKey]
  let skill = ["swordmaster", "necromancer", "witch", "archer", "magicswordmaster", "thief", "shadow"]

  let skil = text.trim().toLowerCase()
  if (!skill.includes(skil))
    return m.reply(
      `🃏 *Pilih class skill (Buff) yang kamu inginkan:*

› *1. SWORDMASTER* (Bonus +20% Attack Power di Arena & Hunt)
› *2. ARCHER* (Peluang 20% Evade Hindari Serangan Hunt & Arena)
› *3. NECROMANCER* (Auto-Revive 30 HP kalo tewas di Hunt)
› *4. WITCH* (Bonus +50% EXP di tiap pertarungan)
› *5. MAGICSWORDMASTER* (Bonus +35% Power, tapi kena Recoil -10 HP)
› *6. THIEF* (Bonus cuan uang 30% kalo berhasil merampok / rob)
› *7. SHADOW* (Bonus Assassin: Peluang dicounter turun tajam & extra cuan bunuh)

*Cara menggunakan:*
${usedPrefix + command} <namaskill>
     
*Contoh:*
${usedPrefix + command} shadow
`.trim(),
    )

  if (!user.skill) {
    user.skill = skil
    m.reply(`✨ *CLASS BERHASIL DIPILIH!*\nKamu sekarang mewarisi skill mematikan dari *${skil.toUpperCase()}*!\nManfaatkan buff-nya saat bermain RPG.`)
  } else {
    m.reply(`⚠️ *CLASS TERKUNCI!*\nKamu sudah memiliki role sakti *${user.skill.toUpperCase()}*. Kekuatan tidak bisa diganti di tengah jalan!`)
  }
}
handler.help = ["selectskill"]
handler.tags = ["rpg"]
handler.command = /^(s(e)?lectskill)$/i
handler.register = true
handler.group = true
handler.rpg = true
export default handler
