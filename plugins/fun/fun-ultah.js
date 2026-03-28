function calculateBirthdayInfo(birthDate, birthMonth, birthYear) {
  const today = new Date()
  const currentYear = today.getFullYear()

  let age = currentYear - birthYear
  const thisYearBirthDay = new Date(currentYear, birthMonth - 1, birthDate)
  if (today < thisYearBirthDay) age--

  let nextBirthDay = new Date(currentYear, birthMonth - 1, birthDate)
  if (today > thisYearBirthDay) nextBirthDay.setFullYear(currentYear + 1)

  const daysUntilBirthday = Math.ceil((nextBirthDay - today) / (1000 * 60 * 60 * 24))
  return { daysUntilBirthday: daysUntilBirthday === 0 ? 0 : daysUntilBirthday, age }
}

function capitalize(word) {
  if (!word) return ""
  return word.charAt(0).toUpperCase() + word.slice(1)
}

let handler = async (m, { conn, usedPrefix, command, text, senderKey }) => {
  global.db.data.bots.ultah[m.chat] = global.db.data.bots.ultah[m.chat] || {}
  const ultah = global.db.data.bots.ultah[m.chat]
  const args = (text || "").trim().split(/\s+/)
  const sub = (args[0] || "").toLowerCase()
  const sisaText = args.slice(1).join(" ")
  const prefix = usedPrefix + command

  switch (sub) {
    case "del":
    case "hapus":
    case "delete": {
      if (sisaText === "tidak") return m.reply("Oke!")
      if (typeof ultah[senderKey] === "undefined") return m.reply("Kamu belum mendaftarkan tanggal lahir!")
      delete ultah[senderKey]
      m.reply(`Sukses menghapus tanggal lahir, silahkan masukan ulang dengan command *${prefix} DD-MM-YYYY*`)
      break
    }

    case "list":
    case "daftar":
    case "cek": {
      const entries = Object.entries(ultah)
      const chatName = await conn.getName(m.chat)
      if (!entries.length) return m.reply(`Tidak ada ultah yang ada di ${chatName}`)

      const userNames = await Promise.all(entries.map(async ([v]) => await conn.getName(v)))
      const data = entries.map(([, { tanggal, bulan, tahun }], index) => {
        const userName = capitalize(userNames[index] || "Unknown")
        const info = calculateBirthdayInfo(tanggal, bulan, tahun)
        return `*${userName}*\nTanggal Lahir : ${tanggal}-${bulan}-${tahun}\nUmur : ${info.age}\n${userName} akan berulang tahun dalam ${info.daysUntilBirthday} hari lagi!`
      })

      m.reply(`List Ultah Yang Ada Di ${chatName}\n\n${data.join("\n\n")}`)
      break
    }

    default: {
      if (text && text.trim()) {
        if (typeof ultah[senderKey] !== "undefined") {
          return conn.textList(
            m.chat,
            "Kamu sudah mendaftarkan tanggal lahir kamu, apakah kamu ingin menggantinya?",
            false,
            [
              [`${prefix} del iya`, "Iya"],
              [`${prefix} del tidak`, "Tidak"],
            ],
            m,
          )
        }

        const input = text.trim()
        const parts = input.split(/-|\//)
        if (!parts[0] || !parts[1] || !parts[2]) return m.reply(`Format tidak valid! Gunakan DD-MM-YYYY\n\nContoh:\n${prefix} 02-06-2000`)
        if (parts[0].length > 2) return m.reply("Tanggal yang kamu masukan tidak valid")
        if (parts[1].length > 2) return m.reply("Bulan yang kamu masukan tidak valid")
        if (parts[2].length !== 4) return m.reply("Tahun yang kamu masukan tidak valid")
        if (parseInt(parts[0]) > 31) return m.reply("Maksimal tanggal hanya 31 Hari")
        if (parseInt(parts[1]) > 12) return m.reply("Maksimal bulan hanya 12 Bulan")
        if (parseInt(parts[2]) < 1970) return m.reply("Invalid tahun!")
        if (parseInt(parts[2]) >= new Date().getFullYear()) return m.reply("Dari masa depan lu?")
        if (parseInt(parts[2]) > new Date().getFullYear() - 8) return m.reply("Invalid!")

        ultah[senderKey] = { tanggal: parseInt(parts[0]), bulan: parseInt(parts[1]), tahun: parseInt(parts[2]) }
        m.reply(`Done! \n_Silahkan cek dengan command *${prefix} list*_`)
        return
      }

      const lists = [
        [`${prefix} del`, "1", "🗑️ Hapus Tanggal Lahir\nHapus data tanggal lahir kamu"],
        [`${prefix} list`, "2", "📋 Daftar Ultah\nLihat semua ulang tahun member"],
      ]
      await conn.textList(m.chat, `*🎂 ULTAH*\n\n_Kelola tanggal ulang tahun member_\n\n*Cara daftar tanggal lahir:*\n> ${prefix} DD-MM-YYYY\n\n_Contoh: ${prefix} 02-06-2000_\n\n_Pilih menu di bawah:_`, false, lists, m)
    }
  }
}

handler.help = ["ultah"]
handler.tags = ["fun"]
handler.command = /^ultah$/i

export default handler
