let badwordRegex = /anj(k|g)|ajn?(g|k)|a?njin(g|k)|bajingan|b(a?n)?gsa?t|ko?nto?l|me?me?(k|q)|pe?pe?(k|q)|meki|titi(t|d)|pe?ler|tetek|toket|ngewe|go?blo?k|to?lo?l|idiot|(k|ng)e?nto?(t|d)|jembut|bego|dajj?al|janc(u|o)k|pantek|puki ?(mak)?|kimak|kampang|lonte|col(i|mek?)|pelacur|henceu?t|nigga|fuck|dick|bitch|tits|bastard|asshole/i // tambahin sendiri
import { delay } from "../../lib/func.js"
export async function before(m, { isAdmin, senderKey, conn, setting }) {
  if (!/lid|@s.whatsapp.net/.test(senderKey)) return
  if (m.fromMe || !m.isGroup) return
  let chat = global.db.data.chats[m.chat]
  let user = global.db.data.users[senderKey]

  let isBadword = badwordRegex.exec(m.text)
  if (chat.antiBadword && isBadword && m.isGroup) {
    if (!isAdmin) {
      user.warning += 1

      await conn.sendMessage(m.chat, { delete: m.key })
      await conn.readAndComposing(m)

      if (setting.delay > 0) await delay(setting.delay)

      await m.reply(`${user.warning >= 5 ? "*📮 Warning Kamu Sudah Mencapai 5 Maka Kamu Akan Dikick!*" : "*📮 Kata Kata Toxic Terdeteksi*"}

あ Warning: ${user.warning} / 5

[❗] Jika warning mencapai 5 Kamu akan dikeluarkan dari group

“Barang siapa yang beriman kepada Allah dan Hari Akhir maka hendaklah dia berkata baik atau diam” (HR. al-Bukhari dan Muslim).`)

      if (user.warning >= 5) {
        user.warning = 0
        conn.groupParticipantsUpdate(m.chat, [senderKey], "remove")
      }
    }
  }
  return !0
}
