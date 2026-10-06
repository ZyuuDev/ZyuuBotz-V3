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
      delete conn.akinator[senderKey]
      m.reply("Berhasil keluar dari sesi Akinator.")
      break

    case "start":
      if (senderKey in room) return conn.reply(m.chat, "Anda masih berada dalam sesi Akinator.", m)
      try {
        room[senderKey] = new Akinator({ region: "id" })
        await room[senderKey].start()

        const { question } = room[senderKey]
        room[senderKey].currentStep = 1

        room[senderKey].chat = await conn.textList(m.chat, `*Akinator*\n\n${question}\n\n_Step 1 — pilih jawaban di bawah:_`, false, ANSWER_LIST(usedPrefix), m)

        room[senderKey].waktu = setTimeout(() => {
          conn.reply(m.chat, "Waktu memilih Akinator telah habis.", room[senderKey]?.chat)
          delete conn.akinator[senderKey]
        }, 5 * 60000)
      } catch (err) {
        delete room[senderKey]
        conn.reply(m.chat, "Gagal memulai sesi Akinator. Silakan coba lagi.", m)
      }
      break

    default: {
      const caption = `*Akinator*\n\nAkinator adalah permainan yang berupaya menebak tokoh atau karakter melalui serentetan pertanyaan.\n\n_${senderKey in room ? "Kamu masih dalam sesi Akinator." : "Mulai sesi baru untuk bermain."}_`
      const list = [
        [`${usedPrefix + command} start`, "1", "Mulai Game\nMulai sesi Akinator baru"],
        [`${usedPrefix + command} end`, "2", "Keluar Sesi\nKeluar dari sesi Akinator"],
      ]
      await conn.textList(m.chat, caption, fs.readFileSync("./media/akinator.jpg"), list, m)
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
