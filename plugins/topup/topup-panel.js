import fs from "fs"
const panelPrice = JSON.parse(fs.readFileSync("./json/panelPrice.json", "utf-8"))

const handler = async (m, { conn, text, usedPrefix, senderKey }) => {
  if (!text) {
    let caption = `*Daftar Panel*\n\nSilahkan Pilih Paket Yang Ingin Kamu Beli!\n_Kami menjamin keamanan dan kenyamanan data Anda!_`
    let list = panelPrice.map((v, i) => {
      return [`${usedPrefix}panel ${v.index}`, (i + 1).toString(), `${v.title} ( Rp ${toRupiah(v.price)} )\nCPU : ${v.cpu ? v.cpu : "Unlimited"} %\nRAM : ${v.ram ? v.ram : "Unlimited"} GB\nDISK : ${v.disk ? v.disk : "Unlimited"} GB`]
    })
    await conn.textList(m.chat, caption, false, list, m)
  } else {
    let inputIndex = parseInt(text)
    if (isNaN(inputIndex)) return m.reply(`Format tidak valid! Gunakan ${usedPrefix}panel untuk melihat daftar.`)

    let panel = panelPrice.find((v) => v.index == parseInt(inputIndex))
    if (!panel) return m.reply(`Paket Tidak Tersedia!`)
    let caption = `${panel.title}\n\nCPU : ${panel.cpu ? panel.cpu : "Unlimited"} %\nRAM : ${panel.ram ? panel.ram : "Unlimited"} GB\nDISK : ${panel.disk ? panel.disk : "Unlimited"} GB\nHarga : Rp ${toRupiah(panel.price)}`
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
