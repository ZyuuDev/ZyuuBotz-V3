import fs from "fs"

const ANSWER_LIST = (usedPrefix) => [
  [`${usedPrefix}answer 0`, "0", "Ya"],
  [`${usedPrefix}answer 1`, "1", "Tidak"],
  [`${usedPrefix}answer 2`, "2", "Saya Tidak Tahu"],
  [`${usedPrefix}answer 3`, "3", "Mungkin"],
  [`${usedPrefix}answer 4`, "4", "Mungkin Tidak"],
]

let handler = async (m, { conn, usedPrefix, args, senderKey }) => {
  conn.akinator = conn.akinator ? conn.akinator : {}
  if (!(senderKey in conn.akinator)) return m.reply("Kamu belum ada di sesi Akinator.")
  if (!args[0]) return m.reply("Pilih jawaban dari list yang diberikan.")
  if (!/^[01234]$/.test(args[0])) return m.reply("Jawaban tidak valid. Gunakan angka 0–4.")

  const aki = conn.akinator[senderKey]
  clearTimeout(aki.waktu)

  try {
    await aki.answer(args[0])

    if (aki.isWin) {
      const cap = `*Akinator Answer*\n\nDia adalah *${aki.sugestion_name}* dari *${aki.sugestion_desc}*`
      await conn.sendFile(m.chat, aki.sugestion_photo, "akinator.jpg", cap, m)
      delete conn.akinator[senderKey]
      return
    }

    aki.currentStep += 1

    const textMsg = `*Akinator*\n\n_Step ${aki.currentStep} (${aki.progress.toFixed(2)}%)_\n\n${aki.question}\n\n_Pilih jawaban di bawah:_`
    const thumb = fs.existsSync("./media/akinator.jpg") ? fs.readFileSync("./media/akinator.jpg") : false

    try {
      aki.chat = await conn.textList(m.chat, textMsg, thumb, ANSWER_LIST(usedPrefix), m)
    } catch {
      aki.chat = await conn.reply(m.chat, textMsg, m)
    }

    aki.waktu = setTimeout(() => {
      conn.reply(m.chat, "Waktu memilih Akinator telah habis.", aki?.chat)
      aki?.destroy?.()
      delete conn.akinator[senderKey]
    }, 5 * 60000)
  } catch (err) {
    console.error(err)
    conn.reply(m.chat, `Terjadi kesalahan saat memproses jawaban: ${err.message || "Silakan coba lagi."}`, m)
  }
}

handler.command = /^(answer)$/i
handler.limit = true
handler.onlyprem = true
handler.game = true
export default handler
