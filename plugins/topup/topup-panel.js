import fs from "fs"
const panelPrice = JSON.parse(fs.readFileSync("./json/panelPrice.json", "utf-8"))

const handler = async (m, { conn, text, usedPrefix, senderKey }) => {
  if (!text) {
    let caption = `*Daftar Panel*\n\nSilahkan Pilih Paket Yang Ingin Kamu Beli!\n\n*Fitur yang didapatkan:*\n${included.map((v) => `${v.icon} ${v.name}`).join("\n")}\n\n`
    let list = panelPrice.map((v, i) => {
      return [`${usedPrefix}panel ${v.index}`, (i + 1).toString(), `${v.title}\nCPU : ${v.cpu ? `${v.cpu} %` : "Unlimited"}\nRAM : ${v.ram ? `${v.ram} GB` : "Unlimited"}\nDISK : ${v.disk ? `${v.disk} GB` : "Unlimited"} \nHarga : Rp ${toRupiah(v.price)}`]
    })
    await conn.textList(m.chat, caption, false, list, m)
  } else {
    let inputIndex = parseInt(text)
    if (isNaN(inputIndex)) return m.reply(`Format tidak valid! Gunakan ${usedPrefix}panel untuk melihat daftar.`)

    let panel = panelPrice.find((v) => v.index == parseInt(inputIndex))
    if (!panel) return m.reply(`Paket Tidak Tersedia!`)
    let caption = `${panel.title}\n\nCPU : ${panel.cpu ? `${panel.cpu} %` : "Unlimited"}\nRAM : ${panel.ram ? `${panel.ram} GB` : "Unlimited"}\nDISK : ${panel.disk ? `${panel.disk} GB` : "Unlimited"}\nHarga : Rp ${toRupiah(panel.price)}`
    await conn.textList(
      m.chat,
      `${caption} \n\nSilahkan Pilih Metode Pembayaran Kamu!`,
      false,
      [
        [`${usedPrefix}pembayaran panel${panel.index}|${senderKey}|${panel.price}|${panel.title}|qris`, "1", "QRIS"],
        [`${usedPrefix}pembayaran panel${panel.index}|${senderKey}|${panel.price}|${panel.title}|deposit`, "2", "Deposit"],
      ],
      m
    )
  }
}
handler.help = ["panel"]
handler.tags = ["topup", "main"]
handler.command = /^(panel)$/i

export default handler

const toRupiah = (number) => parseInt(number).toLocaleString().replace(/,/g, ".")

const included = [
  { name: "Garansi Uang Kembali", icon: "💰" },
  { name: "Support 24/7", icon: "🕒" },
  { name: "Terdapat Database SQL, Pm2, Puppeteer & Chromium", icon: "🤖" },
  { name: "Running Minecraft Server", icon: "🪓" },
  { name: "Running Telegram/WhatsApp/Discord Bot", icon: "📱" },
  { name: "Running Web Server ( Html, PHP, NodeJS )", icon: "🌐" },
]
