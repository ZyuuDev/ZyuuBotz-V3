let handler = async (m, { conn }) => {
  const ultah = global.db.data.bots.ultah[m.chat] || {}
  const entries = Object.entries(ultah)

  if (!entries.length) {
    const chatName = await conn.getName(m.chat)
    return m.reply(`Tidak ada ultah yang ada di ${chatName}`)
  }

  // Fetch all names first to avoid multiple awaits in loop
  const chatName = await conn.getName(m.chat)
  const userNames = await Promise.all(
    entries.map(async ([v]) => {
      const user = global.db.data.users[v]
      return user?.registered ? user.name : await conn.getName(v)
    })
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
