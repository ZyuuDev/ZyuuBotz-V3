import { makeChild, stopChild, restartAfterPair, normalizeMsisdn, canon } from "./jadibot-main.js"
import { DisconnectReason } from "@whiskeysockets/baileys"

let handler = async (m, { conn, text, usedPrefix, user, isMods }) => {
  if (conn.user?.jid && global.conn?.user?.jid && conn.user.jid !== global.conn.user.jid) {
    return conn.reply(m.chat, "Perintah ini hanya di bot utama.", m)
  }

  const parts = String(text || "")
    .trim()
    .split(/\s+/)
  const msisdn = normalizeMsisdn(parts[0] || "")

  if (!msisdn) {
    return conn.reply(m.chat, `Masukan format yang benar!\n\nContoh:\n${usedPrefix}jadibot 62xxxxxxxxxx`, m)
  }

  if (!isMods && !user.jadibotList.find((v) => v.nomor === msisdn)) return conn.reply(m.chat, `Kamu tidak memiliki akses untuk menghubungi jadibot dengan nomor ${msisdn}`, m)

  const bot = global.db.data.bots || {}

  if (bot.jadibot[msisdn]?.expiredAt && bot.jadibot[msisdn].expiredAt < Date.now()) {
    await conn.reply(m.chat, `Sesi ${canon(msisdn)} telah kadaluarsa. Silahkan daftar ulang dengan perintah\n*${usedPrefix}jadibot 62xxxxxxxxxx*.`, m)
    return await stopChild(msisdn, "expired")
  }

  const child = await makeChild(msisdn)

  let waitingPairAck = false
  child.ev.on("connection.update", async ({ connection, lastDisconnect }) => {
    if (connection === "close") {
      const code = lastDisconnect?.error?.output?.statusCode || lastDisconnect?.error?.statusCode
      const isLoggedOut = code === DisconnectReason.loggedOut
      if (!isLoggedOut && (code === 515 || code === 410 || waitingPairAck)) {
        waitingPairAck = false
        await restartAfterPair({ msisdn, m, conn, why: `code ${code || "stream closed"}` })
      } else if (isLoggedOut) {
        await conn.reply(m.chat, `Sesi ${canon(msisdn)} telah keluar (logged out). Silahkan daftar ulang dengan perintah yang sama.`, m)
        await stopChild(msisdn, "logged out")
      }
    }
  })

  if (child?.__already || child?.user?.id) {
    await conn.reply(m.chat, `Berhasil menyambungkan ulang sesi ${canon(msisdn)} sebagai ${child.user?.id}`, m)
  } else {
    await conn.reply(m.chat, `Gagal menyambungkan sesi ${canon(msisdn)}. Silahkan daftar ulang dengan perintah *${usedPrefix}jadibot 62xxxxxxxxxx*`, m)
    await stopChild(msisdn, "failed")
  }
}

handler.help = ["reconnect"]
handler.tags = ["jadibot"]
handler.command = /^(reconnect|reconnectbot|reconnectjadibot)$/i
export default handler
