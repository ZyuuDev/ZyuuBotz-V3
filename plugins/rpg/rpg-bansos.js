import { msToDuration, toRupiah } from "../../lib/func.js"

let handler = async (m, { senderKey, conn, command }) => {
  let user = global.db.data.users[senderKey]
  let __timers = new Date() - (user.lastbansos || 0)
  let _timers = 3600000 - __timers
  let timers = msToDuration(_timers)

  if (user.money < 3000000) return m.reply(`Kamu harus mempunyai *${toRupiah(3000000)} Money* ${global.rpg.emoticon("money")} untuk menggunakan fitur ini!`)

  if (new Date() - (user.lastbansos || 0) > 3600000) {
    let rand = Math.random()
    user.lastbansos = new Date() * 1

    if (rand < 0.4) {
      // Korupsi ketahuan
      let denda = Math.floor(user.money * 0.15) // Denda 15% dari total uang
      if (denda < 3000000) denda = 3000000 // Minimal denda 3jt
      user.money -= denda
      let skenario = ["Kamu tertangkap KPK saat sedang belanja barang mewah! 🚓", "Aksi korupsi bansosmu dibocorkan oleh orang dalam! 😨", "Warga memergokimu menimbun bansos di gudang rahasia! 😡"]
      let msg = `${skenario[Math.floor(Math.random() * skenario.length)]}\nKamu harus membayar denda *${toRupiah(denda)} Money* ${global.rpg.emoticon("money")}`
      conn.sendFile(m.chat, "https://telegra.ph/file/afcf9a7f4e713591080b5.jpg", "korupsi.jpg", msg, m)
    } else if (rand < 0.7) {
      // Sukses
      let reward = Math.floor(Math.random() * 4000000) + 1000000 // 1jt - 5jt
      user.money += reward
      let skenario = ["Aksi penyelewengan dana berhasil mulus tanpa jejak! 😎", "Kamu pandai memalsukan laporan keuangan bansos! 📈", "Proyek bansos turun dan kamu mendapat bagian besar! 🤑"]
      let msg = `${skenario[Math.floor(Math.random() * skenario.length)]}\nKamu mendapatkan *${toRupiah(reward)} Money* ${global.rpg.emoticon("money")}`
      conn.sendFile(m.chat, "https://telegra.ph/file/d31fcc46b09ce7bf236a7.jpg", "korupsi.jpg", msg, m)
    } else {
      // Lolos tapi ga dapet apa-apa
      let skenario = ["Rencana korupsi hampir ketahuan, kamu panik dan kabur berlari! 🏃‍♂️💨", "Satgas mendadak sidak, kamu membuang uang hasil bansos ke sungai! 💧", "Target operasi bocor, kamu mengurungkan niat demi keamanan! 🕵️"]
      m.reply(skenario[Math.floor(Math.random() * skenario.length)] + "\nKamu tidak mendapat uang maupun hukuman.")
    }
  } else m.reply(`Silahkan Menunggu ${timers} Untuk ${command} Lagi`)
}

handler.help = ["korupsi"]
handler.tags = ["rpg"]
handler.command = /^(bansos|korupsi)$/i
handler.register = true
handler.group = true
handler.rpg = true
export default handler
