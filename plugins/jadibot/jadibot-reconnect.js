import { makeChild, stopChild, restartAfterPair, canon } from "./jadibot-main.js"
import { DisconnectReason } from "@whiskeysockets/baileys"

let handler = async (m, { conn, text, usedPrefix, senderKey }) => {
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

  const child = await makeChild(num)

  let waitingPairAck = false
  child.ev.on("connection.update", async ({ connection, lastDisconnect }) => {
    if (connection === "close") {
      const code = lastDisconnect?.error?.output?.statusCode || lastDisconnect?.error?.statusCode
      const isLoggedOut = code === DisconnectReason.loggedOut
      if (!isLoggedOut && (code === 515 || code === 410 || waitingPairAck)) {
        waitingPairAck = false
        await restartAfterPair({ num, m, conn, why: `code ${code || "stream closed"}` })
      } else if (isLoggedOut) {
        await conn.reply(m.chat, `Sesi ${num} telah keluar (logged out). Silahkan daftar ulang dengan perintah *${usedPrefix}jadibot 62xxxxxxxxxx*`, m)
        await stopChild(num, "stopped")
      }
    }
  })

  if (child?.__already || child?.user?.id) {
    await conn.reply(m.chat, `Berhasil menyambungkan ulang sesi ${num} sebagai ${child.user?.id}`, m)
  } else {
    await conn.reply(m.chat, `Gagal menyambungkan sesi ${num}. Silahkan daftar ulang dengan perintah *${usedPrefix}jadibot 62xxxxxxxxxx*`, m)
    await stopChild(num, "stopped")
  }
}

handler.help = ["reconnect"]
handler.tags = ["jadibot"]
handler.command = /^(reconnect|reconnectbot|reconnectjadibot)$/i
handler.botUtama = true
export default handler
