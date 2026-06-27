let handler = async (m, { senderKey, args, usedPrefix, __dirname }) => {
  let user = global.db.data.users[senderKey]
  let emot = (v) => global.rpg.emoticon(v)
  let type = (args[0] || "").toLowerCase()

  let count = args[1] ? Math.max(parseInt(args[1]), 1) : 1
  if (isNaN(count)) count = 1

  let item = makanan.filter((v) => v in user && user[v] > 0)
  let listMakanan = item
    .map((v) => {
      return `• ${capitalize(v)} ${emot(v)} x${user[v]}`
    })
    .join("\n")

  if (!type) return m.reply(item.length ? `Kamu ingin makan apa? \n\n${listMakanan}` : "Sepertinya kamu belum mempunyai makanan, silahkan masak terlebih dahulu menggunakan command *#cook*")
  if (!makanan.includes(type)) return m.reply(item.length ? `Nama makanan tidak valid \n\n${listMakanan}` : "Sepertinya kamu belum mempunyai makanan, silahkan masak terlebih dahulu menggunakan command *#cook*")
  if (user.energy >= 100) return m.reply("Energy kamu masih penuh!")

  if (!user[type] || user[type] < count) count = user[type] || 0
  if (count < 1) return m.reply("Makanan tidak cukup.")

  let energyTotal = /pisang|anggur|mangga|jeruk|apel/i.test(type) ? 20 : 40
  let recovered = energyTotal * count

  m.reply(`${getRandomEatingText()}\nMemulihkan ${recovered} energi. (Sisa ${type}: ${user[type] - count})`)

  user[type] -= count
  user.energy = Math.min(100, (user.energy || 0) + recovered)
}
handler.help = ["eat"]
handler.tags = ["rpg"]
handler.command = /^(makan|eat)$/i
handler.register = true
handler.group = true
handler.rpg = true
export default handler

function getRandomEatingText() {
  let texts = ["Nyam-nyam!", "Mmm nyam-nyam!", "Nyam-nyam enak!", "Nyam-nyam lezat!", "Nyam-nyam mantap!", "Nyam-nyam banget!", "Nyam-nyam sedap!", "Nyam-nyam seru!"]
  let randomIndex = Math.floor(Math.random() * texts.length)
  return texts[randomIndex]
}

let makanan = ["steak", "ayam_goreng", "ribs", "roti", "udang_goreng", "bacon", "pisang", "anggur", "mangga", "jeruk", "apel"]

function capitalize(word) {
  if (!word) return ""
  return word.charAt(0).toUpperCase() + word.substr(1)
}
