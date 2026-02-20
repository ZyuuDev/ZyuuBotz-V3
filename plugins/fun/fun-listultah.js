let handler = async (m, { conn }) => {
  const ultah = global.db.data.bots.ultah[m.chat] || {}
  const entries = Object.entries(ultah)
  const chatName = await conn.getName(m.chat)

  if (!entries.length) {
    return m.reply(`Tidak ada ultah yang ada di ${chatName}`)
  }

  const userNames = await Promise.all(
    entries.map(async ([v]) => {
      return await conn.getName(v)
    }),
  )

  const data = entries.map(([v, { tanggal, bulan, tahun }], index) => {
    const userName = capitalize(userNames[index] || "Unknown")
    const info = calculateBirthdayInfo(tanggal, bulan, tahun)

    return `*${userName}*
Tanggal Lahir : ${tanggal}-${bulan}-${tahun}
Umur : ${info.age}
${userName} akan berulang tahun dalam ${info.daysUntilBirthday} hari lagi!`
  })

  const caption = `List Ultah Yang Ada Di ${chatName}\n\n${data.join("\n\n")}`
  m.reply(caption)
}

handler.help = ["listultah"]
handler.tags = ["fun"]
handler.command = /^(listulta(h)?)$/i

export default handler

function calculateBirthdayInfo(birthDate, birthMonth, birthYear) {
  const today = new Date()
  const currentYear = today.getFullYear()

  // Calculate age
  let age = currentYear - birthYear
  const thisYearBirthDay = new Date(currentYear, birthMonth - 1, birthDate)

  if (today < thisYearBirthDay) {
    age--
  }

  // Calculate next birthday
  let nextBirthDay = new Date(currentYear, birthMonth - 1, birthDate)

  if (today > thisYearBirthDay) {
    nextBirthDay.setFullYear(currentYear + 1)
  }

  // Calculate days until birthday (handle today case)
  const daysUntilBirthday = Math.ceil((nextBirthDay - today) / (1000 * 60 * 60 * 24))

  return {
    daysUntilBirthday: daysUntilBirthday === 0 ? 0 : daysUntilBirthday,
    age,
  }
}

function capitalize(word) {
  if (!word) return ""
  return word.charAt(0).toUpperCase() + word.slice(1)
}
