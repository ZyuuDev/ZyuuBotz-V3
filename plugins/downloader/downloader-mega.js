import { File } from "megajs"
import { fileTypeFromBuffer } from "file-type"
import { ephemeral } from "../../lib/func.js"

let handler = async (m, { conn, args, usedPrefix, command, senderKey }) => {
  try {
    conn.mega = conn.mega ? conn.mega : {}
    if (!args[0]) {
      return m.reply(`Masukan Url!\n\nContoh :\n${usedPrefix + command} https://mega.nz/file/FltHDCzD#oNm8SD_e9oFTCczmnEW4zB9gsakSGzVaVtd9euj7yK8`)
    }
    if (senderKey in conn.mega) {
      return m.reply("Kamu Masih Mendownload!")
    }
    await conn.loading(m, conn)
    conn.mega[senderKey] = true
    let file = File.fromURL(args[0])
    file = await file.loadAttributes()
    let data = await file.downloadBuffer()
    let mimetype = await fileTypeFromBuffer(data)
    await conn.sendMessage(m.chat, { document: data, fileName: file.name, mimetype }, { quoted: m, ephemeralExpiration: ephemeral(conn, m) })
  } finally {
    await conn.loading(m, conn, true)
    delete conn.mega[senderKey]
  }
}
handler.help = ["mega"]
handler.tags = ["downloader"]
handler.command = /^mega(dl)?$/i
handler.limit = true
export default handler
