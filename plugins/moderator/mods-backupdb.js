import { runBackupDB } from "../../lib/autoScedule.js"

const MAX_BACKUP_HOURS = 168
const TARGETS = { wa: "wa", tele: "tele", both: "both" }

let handler = async (m, { conn, args, usedPrefix, command }) => {
  const bots = global.db.data.bots

  if (!args[0]) {
    await m.reply("Memproses backup database, harap tunggu...")
    await runBackupDB(conn, m.chat, m, "both")
    return
  }

  if (args[0] in TARGETS) {
    await m.reply("Memproses backup database, harap tunggu...")
    await runBackupDB(conn, m.chat, m, TARGETS[args[0]])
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
      `Kirim WA: *${usedPrefix}${command} wa*\n` +
      `Kirim Telegram: *${usedPrefix}${command} tele*\n` +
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
