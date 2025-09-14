import moment from "moment-timezone"

let handler = async (m, { senderKey, conn, text, usedPrefix, command }) => {
  try {
    const [text, chatTime, statusBarTime] = text.split("|")

    const time = moment.tz("Asia/Jakarta").format("HH:mm:ss")

    chatTime = chatTime || time
    statusBarTime = statusBarTime || time

    if (!caption) return m.reply(`Masukan text! \n\nContoh: \n${usedPrefix + command} Halo|${chatTime}|${statusBarTime}`)

    await conn.loading(m, conn)

    const result = global.API("ryhar", "/api/maker/fakechatiphone", { text, chatTime, statusBarTime }, "apikey")

    await conn.sendFile(m.chat, result, null, "Ini Dia Kak", m)
  } finally {
    await conn.loading(m, conn, true)
  }
}
handler.help = ["iqc"]
handler.tags = ["maker"]
handler.command = /^(iqc)$/i
handler.limit = true
export default handler
