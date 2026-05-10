import { runBackupDB } from "../../lib/autoScedule.js"

const MAX_BACKUP_HOURS = 168

let handler = async (m, { conn, args, usedPrefix, command }) => {
  const bots = global.db.data.bots

  if (!args[0]) {
    const caption = `*Backup Database*\nPilih tujuan pengiriman backup:`
    const list = [
      [`${usedPrefix}${command} wa`, "1", "Kirim ke WhatsApp\nBot akan mengirimkan file database langsung ke chat ini"],
      [`${usedPrefix}${command} tele`, "2", "Kirim ke Telegram\nBot akan mengirimkan file database ke Telegram yang terhubung"],
      [`${usedPrefix}${command} both`, "3", "Kirim ke Keduanya\nBot akan mengirimkan file database ke WhatsApp dan Telegram"],
    ]
    return conn.textList(m.chat, caption, false, list, m)
  }

  if (args[0] === "wa" || args[0] === "tele" || args[0] === "both") {
    await m.reply("Memproses backup database, harap tunggu...")
    await runBackupDB(conn, m.chat, m, args[0])
    return
  }

  if (/^off$/i.test(args[0])) {
    bots.backupDBInterval = 0
    return m.reply("Auto backup database dinonaktifkan.")
  }

  const hours = parseInt(args[0])
  if (isNaN(hours) || hours < 1 || hours > MAX_BACKUP_HOURS) {
    return m.reply(
      `Masukkan angka jam yang valid (1 - ${MAX_BACKUP_HOURS}).\n` +
      `Contoh: *${usedPrefix}${command} 6*\n` +
      `Matikan: *${usedPrefix}${command} off*`
    )
  }

  bots.backupDBInterval = hours
  bots.lastBackupDB = Date.now()

  const hasTelegram = !!(process.env.BOT_TELE_TOKEN && process.env.TELE_CHAT_ID)
  await m.reply(`Auto backup database aktif setiap *${hours} jam*.\nTelegram : ${hasTelegram ? "Aktif" : "Tidak aktif (BOT_TELE_TOKEN / TELE_CHAT_ID belum diset)"}`)
}

handler.help = ["backupdb"]
handler.tags = ["mods"]
handler.command = /^backupdb$/i
handler.mods = true
handler.private = true

export default handler
