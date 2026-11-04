import { getPackages } from "../../lib/panel.js"
import { toRupiah } from "../../lib/func.js"

const isValidEmail = (email) => {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

const formatPackageCatalog = (packages, deposit) => {
  const lines = [
    `*KATALOG PANEL PTERODACTYL*`,
    `Saldo Deposit: *Rp ${toRupiah(deposit || 0)}*`,
    ``,
    `Pilih paket server yang tersedia di bawah ini:`,
  ]
  return lines.join("\n")
}

const showOrderConfirmation = async (conn, m, usedPrefix, pkg, serverName, email, senderKey) => {
  const code = `panel_${pkg.id}`
  const targetNumber = senderKey.split("@")[0]
  const caption = [
    `*KONFIRMASI PEMESANAN SERVER*`,
    ``,
    `Paket: *${pkg.name}*`,
    `RAM: *${pkg.specs?.ram || "-"}* | CPU: *${pkg.specs?.cpu || "-"}* | Disk: *${pkg.specs?.disk || "-"}*`,
    `Nama Server: *${serverName}*`,
    `Email Klien: *${email}*`,
    `Durasi: *1 Bulan*`,
    `Total Harga: *Rp ${toRupiah(pkg.price)}*`,
    ``,
    `Silakan pilih metode pembayaran di bawah:`,
  ].join("\n")

  const buttons = [
    [`${usedPrefix}pembayaran ${code}|${targetNumber}|${pkg.price}|${pkg.name}|qris`, "1", "QRIS"],
    [`${usedPrefix}pembayaran ${code}|${targetNumber}|${pkg.price}|${pkg.name}|deposit`, "2", "Saldo Deposit"],
  ]

  await conn.textList(m.chat, caption, false, buttons, m)
}

let handler = async (m, { conn, text, usedPrefix, command, senderKey, user }) => {
  const res = await getPackages()
  if (!res.success || !Array.isArray(res.data) || res.data.length === 0) {
    return m.reply(res.message || "Layanan paket panel saat ini sedang tidak tersedia.")
  }

  const packages = res.data
  packages.sort((a, b) => Number(a.price) - Number(b.price) || (a.name || "").localeCompare(b.name || ""))

  if (!text) {
    const caption = formatPackageCatalog(packages, user.deposit)
    const rows = packages.map((pkg, i) => {
      const stockText = pkg.stock > 0 ? `Stok: ${pkg.stock}` : "Habis"
      return [
        `${usedPrefix}orderpanel ${pkg.id}`,
        (i + 1).toString(),
        `${pkg.name} (${pkg.specs.ram}) - Rp ${toRupiah(pkg.price)} [${stockText}]`,
      ]
    })
    return await conn.textList(m.chat, caption, false, rows, m)
  }

  const parts = text.split("|").map((v) => v.trim())
  const packageId = parts[0]
  const pkg = packages.find((p) => p.id === packageId)

  if (!pkg) {
    return m.reply(`Paket dengan ID *${packageId}* tidak ditemukan. Ketik *${usedPrefix}panel* untuk melihat daftar paket.`)
  }

  if (pkg.stock <= 0) {
    return m.reply(`Maaf, stok untuk paket *${pkg.name}* sedang habis. Silakan pilih paket lainnya.`)
  }

  if (parts.length < 3) {
    const inputPrompt = [
      `Anda memilih *${pkg.name}* (Rp ${toRupiah(pkg.price)}).`,
      ``,
      `Silakan balas pesan ini dengan format:`,
      `*NamaServer|Email*`,
      ``,
      `Contoh: *Server Minecraft|user@gmail.com*`,
    ].join("\n")
    return await conn.textInput(m.chat, inputPrompt, false, `${usedPrefix}orderpanel ${packageId}|INPUT`, m)
  }

  const serverName = parts[1]
  const email = parts[2].toLowerCase()

  if (!serverName || serverName.length < 3) {
    return m.reply("Nama server minimal 3 karakter.")
  }

  if (!isValidEmail(email)) {
    return m.reply("Format email tidak valid. Pastikan alamat email benar.")
  }

  const selectedNodeId = pkg.availableNodes?.[0]?.id || ""
  const selectedEggId = pkg.availableEggs?.[0]?.id || ""

  if (!selectedNodeId || !selectedEggId) {
    return m.reply("Konfigurasi node atau egg untuk paket ini belum tersedia.")
  }

  if (!global.db.data.bots.panelOrders) global.db.data.bots.panelOrders = {}
  global.db.data.bots.panelOrders[senderKey] = {
    packageId: pkg.id,
    serverName,
    clientEmail: email,
    clientName: user.registered ? user.name : m.name,
    selectedNodeId,
    selectedEggId,
    durationMonths: 1,
    price: pkg.price,
    packageName: pkg.name,
  }

  await showOrderConfirmation(conn, m, usedPrefix, pkg, serverName, email, senderKey)
}

handler.help = ["panel", "orderpanel"]
handler.tags = ["topup"]
handler.command = /^(panel|orderpanel|belipanel)$/i
handler.botUtama = true

export default handler
