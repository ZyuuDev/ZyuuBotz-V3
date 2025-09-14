import moment from "moment-timezone"

let handler = async (m, { senderKey, conn, text: textInput, usedPrefix, command }) => {
  try {
    const [text, chatTime, statusBarTime] = textInput.split("|")

    const time = moment.tz("Asia/Jakarta").format("HH:mm:ss")

    const _chatTime = chatTime || time
    const _statusBarTime = statusBarTime || time

    if (!caption) return m.reply(`Masukan text! \n\nContoh: \n${usedPrefix + command} Halo|${_chatTime}|${_statusBarTime}`)

    await conn.loading(m, conn)

    const result = global.API("ryhar", "/api/maker/fakechatiphone", { text, chatTime: _chatTime, statusBarTime: _statusBarTime }, "apikey")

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
