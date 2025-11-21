import { stopChild, canon, digit } from "./jadibot-main.js"

let handler = async (m, { conn, text, usedPrefix, command, senderKey }) => {
  let num = canon(text || "")

  const jadibot = global.db.data.bots.jadibot

  if (!num) {
    const keys = Object.keys(jadibot).filter((v) => jadibot[v].owner === senderKey)
    if (keys.length > 1) {
      const list = await Promise.all(
        keys.map(async (v, i) => {
          return [`${usedPrefix + command} ${v}`, (i + 1).toString(), `${await conn.getName(v + "@s.whatsapp.net")} ( ${v} )`]
        })
      )
      await conn.textList(m.chat, `Silahkan Pilih Jadibot Yang Mau Diperpanjang.`, false, list, m)
    } else if (keys.length === 1) {
      num = keys[0]
    } else {
      return m.reply("Tidak ada sesi jadibot yang kamu miliki.")
    }
  }

  const child = global.conns.find((c) => digit(c.__number || c.user?.id || "") === num)
  if (!child) return conn.reply(m.chat, `Jadibot ${num} tidak ditemukan.`, m)

  await conn.reply(m.chat, `Mematikan jadibot ${num}…`, m)

  try {
    await stopChild(num, "stopped")
  } catch {}

  await conn.reply(m.chat, `Berhasil mematikan jadibot ${num}`, m)
}
handler.help = ["stopbot"]
handler.tags = ["jadibot"]
handler.command = /^(stopbot|stopjadibot)$/i
handler.botUtama = true
export default handler
