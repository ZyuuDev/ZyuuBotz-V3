import axios from "axios"

const handler = async (m, { conn, text, usedPrefix, command }) => {
  try {
    if (!text) return m.reply(`Silakan masukkan nama character!\n\nContoh:\n${usedPrefix + command} Shiroko`)
    await conn.loading(m, conn)
    const { data } = await axios.get("https://raw.githubusercontent.com/SchaleDB/SchaleDB/main/data/en/students.json")
    const student = data.find((v) => v.Name.toLowerCase().includes(text.toLowerCase()) || (v.PersonalName && v.PersonalName.toLowerCase().includes(text.toLowerCase())))
    if (!student) return m.reply("Karakter tidak ditemukan.")
    const image = `https://raw.githubusercontent.com/SchaleDB/SchaleDB/main/images/student/portrait/${student.Id}.webp`
    const characterInfo = `*[ CHARA BLUE ARCHIVE INFO ]*
*• Name :* ${student.Name} (${student.FamilyName || ""} ${student.PersonalName || ""})
*• Age :* ${student.CharacterAge || "-"}
*• Birthday :* ${student.Birthday || student.BirthDay || "-"}
*• School :* ${student.School || "-"}
*• Club :* ${student.Club || "-"}
*• Hobbies :* ${student.Hobby || "-"}
*• Height :* ${student.CharHeightMetric || "-"}
*• Weapon :* ${student.WeaponType || "-"}
*• Role :* ${student.TacticRole || "-"}

${student.ProfileIntroduction || ""}`.trim()
    await conn.sendFile(m.chat, image, "", characterInfo, m)
  } catch (e) {
    throw e
  } finally {
    await conn.loading(m, conn, true)
  }
}

handler.help = ["bluearchive"]
handler.tags = ["anime"]
handler.command = /^(ba|bluearchive)$/i

export default handler
