import { Akinator } from "../../lib/akinator.js"
import fs from "fs"

const ANSWER_LIST = (usedPrefix) => [
  [`${usedPrefix}answer 0`, "0", "Ya"],
  [`${usedPrefix}answer 1`, "1", "Tidak"],
  [`${usedPrefix}answer 2`, "2", "Saya Tidak Tahu"],
  [`${usedPrefix}answer 3`, "3", "Mungkin"],
  [`${usedPrefix}answer 4`, "4", "Mungkin Tidak"],
]

let handler = async (m, { conn, usedPrefix, command, args, senderKey }) => {
  conn.akinator = conn.akinator ? conn.akinator : {}
  let room = conn.akinator

  switch (args[0]) {
    case "end":
      if (!(senderKey in room)) return m.reply("Anda tidak sedang dalam sesi Akinator.")
      clearTimeout(room[senderKey]?.waktu)
      room[senderKey]?.destroy?.()
      delete conn.akinator[senderKey]
      m.reply("Berhasil keluar dari sesi Akinator.")
      break

    case "start":
      if (senderKey in room) return conn.reply(m.chat, "Anda masih berada dalam sesi Akinator.", m)
      try {
        const aki = new Akinator({ region: "id" })
        await aki.start()

        room[senderKey] = aki
        room[senderKey].currentStep = 1

        const textMsg = `*Akinator*\n\n${aki.question}\n\n_Step 1 — pilih jawaban di bawah:_`
        const thumb = fs.existsSync("./media/akinator.jpg") ? fs.readFileSync("./media/akinator.jpg") : false

        try {
          room[senderKey].chat = await conn.textList(m.chat, textMsg, thumb, ANSWER_LIST(usedPrefix), m)
        } catch {
          room[senderKey].chat = await conn.reply(m.chat, textMsg, m)
        }

        room[senderKey].waktu = setTimeout(() => {
          conn.reply(m.chat, "Waktu memilih Akinator telah habis.", room[senderKey]?.chat)
          room[senderKey]?.destroy?.()
          delete conn.akinator[senderKey]
        }, 5 * 60000)
      } catch (err) {
        console.error(err)
        delete room[senderKey]
        conn.reply(m.chat, `Gagal memulai sesi Akinator: ${err.message || "Silakan coba lagi."}`, m)
      }
      break

    default: {
      const caption = `*Akinator*\n\nAkinator adalah permainan yang berupaya menebak tokoh atau karakter melalui serentetan pertanyaan.\n\n_${senderKey in room ? "Kamu masih dalam sesi Akinator." : "Mulai sesi baru untuk bermain."}_`
      const list = [
        [`${usedPrefix + command} start`, "1", "Mulai Game\nMulai sesi Akinator baru"],
        [`${usedPrefix + command} end`, "2", "Keluar Sesi\nKeluar dari sesi Akinator"],
      ]
      const thumb = fs.existsSync("./media/akinator.jpg") ? fs.readFileSync("./media/akinator.jpg") : false
      await conn.textList(m.chat, caption, thumb, list, m).catch(async () => {
        await conn.reply(m.chat, caption, m)
      })
      break
    }
  }
}

handler.help = ["akinator"]
handler.tags = ["game"]
handler.command = /^(akinator)$/i
handler.limit = true
handler.onlyprem = true
handler.game = true
export default handler
