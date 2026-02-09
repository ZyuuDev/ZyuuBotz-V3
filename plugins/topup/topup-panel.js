import fs from "fs"
import { getAdReply } from "../../lib/func.js"
const panelPrice = JSON.parse(fs.readFileSync("./json/panelPrice.json", "utf-8"))

const handler = async (m, { conn, text, usedPrefix, senderKey }) => {
  if (!text) {
    const caption = `*INFO PANEL*\n\nSilahkan Pilih Produk Dibawah Ini, Tersedia Berbagai Macam Kebutuhan Dan Yang Pasti Murah!\n\n_Kirim *${usedPrefix}panel server* untuk melihat info server kami._`
    const list = panelPrice.map((v, i) => {
      return [`${usedPrefix}panel ${v.index}`, (i + 1).toString(), `*${v.title}*\nCPU : ${v.cpu ? `${v.cpu} %` : "Unlimited"}\nRAM : ${v.ram ? `${v.ram} GB` : "Unlimited"}\nDISK : ${v.disk ? `${v.disk} GB` : "Unlimited"} \nHarga : Rp ${toRupiah(v.price)}`]
    })
    const contextInfo = await getAdReply(conn, "RyHar Panel", "Solusi terbaik untuk kebutuhan server kamu!", fs.readFileSync("./media/panel.png"), null, null)
    await conn.textList(m.chat, caption, false, list, m, {
      ...contextInfo,
    })
  } else if (text.includes("server")) {
    const caption = `*INFO SERVER*\n\nBerikut Spesifikasi Server Kami Yang Digunakan Untuk Menyediakan Layanan Panel VPS Ke Kamu!\n\nRegion : ${infoServer.region}\nRAM : ${infoServer.ram}\nvCPU : ${infoServer.vcpu}\nDisk : ${infoServer.disk}\nBandwidth : ${infoServer.bandwidth}\n\nDependencies Yang Terinstall :\n${dependencies.map((dep, i) => `${i + 1}. ${dep}`).join("\n")}`
    await conn.sendFile(m.chat, fs.readFileSync("./media/server.jpg"), "", caption, m)
  } else {
    const inputIndex = parseInt(text)
    if (isNaN(inputIndex)) return m.reply(`Format tidak valid! Gunakan ${usedPrefix}panel untuk melihat daftar.`)

    const panel = panelPrice.find((v) => v.index == parseInt(inputIndex))
    if (!panel) return m.reply(`Paket Tidak Tersedia!`)
    const caption = `*${panel.title}*\n\nCPU : ${panel.cpu ? `${panel.cpu} %` : "Unlimited"}\nRAM : ${panel.ram ? `${panel.ram} GB` : "Unlimited"}\nDISK : ${panel.disk ? `${panel.disk} GB` : "Unlimited"}\nHarga : Rp ${toRupiah(panel.price)}`
    await conn.textList(
      m.chat,
      `${caption} \n\nSilahkan Pilih Metode Pembayaran Kamu!`,
      false,
      [
        [`${usedPrefix}pembayaran panel${panel.index}|${senderKey}|${panel.price}|${panel.title}|qris`, "1", "QRIS"],
        [`${usedPrefix}pembayaran panel${panel.index}|${senderKey}|${panel.price}|${panel.title}|deposit`, "2", "Deposit"],
      ],
      m,
    )
  }
}
handler.help = ["panel"]
handler.tags = ["topup", "main"]
handler.command = /^(panel)$/i
handler.botUtama = true
export default handler

const toRupiah = (number) => parseInt(number).toLocaleString().replace(/,/g, ".")

const dependencies = ["Node.js v20+", "FFmpeg", "ImageMagick", "Git", "PM2", "NPM", "Yarn", "Puppeteer", "Pyhon3", "PHP7+", "Pm2"]

const infoServer = {
  region: "US",
  ram: "24 GB",
  vcpu: "4 Core",
  disk: "100 GB",
  bandwidth: "4 TB",
}
