import { getPackages } from "../../lib/panel.js"
import { toRupiah } from "../../lib/func.js"

let handler = async (m, { conn, args, user, usedPrefix, command, isOwner, isMods }) => {
  if (args.length === 0) {
    return m.reply(`Masukkan ID server yang ingin diperpanjang.\n\nContoh: *${usedPrefix + command} SRV-7A1B2C3D*`)
  }

  const serverId = args[0].trim()
  const userServers = user.servers || []
  const server = userServers.find((s) => s.id === serverId || s.pterodactylIdentifier === serverId)

  if (!server && !isOwner && !isMods) {
    return m.reply(`Server dengan ID *${serverId}* tidak ditemukan di daftar server Anda.`)
  }

  const res = await getPackages()
  if (!res.success || !Array.isArray(res.data)) {
    return m.reply("Gagal mengambil data harga paket panel saat ini.")
  }

  const pkg = res.data.find((p) => p.id === server?.packageId) || res.data[0]
  if (!pkg) {
    return m.reply("Paket untuk server ini tidak ditemukan di katalog.")
  }

  const serverName = server?.name || serverId
  const price = pkg.price
  const code = `panelppj_${serverId}`
  const productName = `Perpanjang ${serverName}`
  const panelUrl = global.config.panel

  const caption = [
    `*KONFIRMASI PERPANJANGAN SERVER*`,
    ``,
    `Server ID: *${serverId}*`,
    `Nama Server: *${serverName}*`,
    `Durasi: *1 Bulan*`,
    `Harga: *Rp ${toRupiah(price)}*`,
    `Link Panel: *${panelUrl}*`,
    ``,
    `Silakan pilih metode pembayaran:`,
  ].join("\n")

  const buttons = [
    [`${usedPrefix}pembayaran ${code}|${serverId}|${price}|${productName}|qris`, "1", "QRIS"],
    [`${usedPrefix}pembayaran ${code}|${serverId}|${price}|${productName}|deposit`, "2", "Saldo Deposit"],
  ]

  await conn.textList(m.chat, caption, false, buttons, m)
}

handler.help = ["perpanjangpanel"]
handler.tags = ["topup"]
handler.command = /^(perpanjangpanel|renewpanel)$/i
handler.botUtama = true
handler.disabled = !global.features?.panelStore

export default handler
