import fs from "fs"
import { getAdReply } from "../../lib/func.js"
const panelPrice = JSON.parse(fs.readFileSync("./json/panelPrice.json", "utf-8"))

const handler = async (m, { conn, text, usedPrefix, senderKey }) => {
  if (!text) {
    let caption = `*RyHar Panel*\nSolusi terbaik untuk kebutuhan server kamu!\n\n*Fitur yang didapatkan:*\n${included.map((v) => `_${v}_`).join("\n")} \n\nTunggu apa lagi? Segera pilih paket yang sesuai dengan kebutuhan kamu!`
    let list = panelPrice.map((v, i) => {
      return [`${usedPrefix}panel ${v.index}`, (i + 1).toString(), `*${v.title}*\n> CPU : ${v.cpu ? `${v.cpu} %` : "Unlimited"}\n> RAM : ${v.ram ? `${v.ram} GB` : "Unlimited"}\n> DISK : ${v.disk ? `${v.disk} GB` : "Unlimited"} \n> Harga : Rp ${toRupiah(v.price)}`]
    })
    const contextInfo = await getAdReply(conn, "RyHar Panel", "Solusi terbaik untuk kebutuhan server kamu!", fs.readFileSync("./media/panel.png"), null, null)
    await conn.textList(m.chat, caption, false, list, m, {
      ...contextInfo,
    })
  } else {
    let inputIndex = parseInt(text)
    if (isNaN(inputIndex)) return m.reply(`Format tidak valid! Gunakan ${usedPrefix}panel untuk melihat daftar.`)

    let panel = panelPrice.find((v) => v.index == parseInt(inputIndex))
    if (!panel) return m.reply(`Paket Tidak Tersedia!`)
    let caption = `*${panel.title}*\n\n> CPU : ${panel.cpu ? `${panel.cpu} %` : "Unlimited"}\n> RAM : ${panel.ram ? `${panel.ram} GB` : "Unlimited"}\n> DISK : ${panel.disk ? `${panel.disk} GB` : "Unlimited"}\n> Harga : Rp ${toRupiah(panel.price)}`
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

const included = ["Garansi Uang Kembali", "Support 24/7", "Terdapat Pm2, Puppeteer & Chromium", "Running Minecraft Server", "Running Telegram/WhatsApp/Discord Bot", "Running Web Server ( Html, PHP, NodeJS )"]
