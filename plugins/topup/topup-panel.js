import { getPackages, getEggs } from "../../lib/panel.js"
import { toRupiah } from "../../lib/func.js"

const isValidEmail = (email) => {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

const formatPackageCatalog = (packages, deposit) => {
  const panelUrl = global.config.panel
  const lines = [
    `*KATALOG PANEL PTERODACTYL*`,
    `Saldo Deposit: *Rp ${toRupiah(deposit || 0)}*`,
    `Link Panel: *${panelUrl}*`,
    ``,
    `Pilih paket server yang tersedia di bawah ini:`,
  ]
  return lines.join("\n")
}

const showNodeSelection = async (conn, m, usedPrefix, pkg, nodes) => {
  const caption = [
    `*PILIH SERVER (NODE)*`,
    ``,
    `Paket: *${pkg.name}* (Rp ${toRupiah(pkg.price)})`,
    ``,
    `Silakan pilih lokasi server/node yang ingin digunakan:`,
  ].join("\n")

  const rows = nodes.map((node, i) => {
    const loc = node.location ? ` (${node.location})` : ""
    return [
      `${usedPrefix}orderpanel ${pkg.id}|${node.id}`,
      (i + 1).toString(),
      `${node.name || node.id}${loc}`,
    ]
  })

  return await conn.textList(m.chat, caption, false, rows, m)
}

const showEggSelection = async (conn, m, usedPrefix, pkg, node, eggs) => {
  const caption = [
    `*PILIH EGG / SOFTWARE*`,
    ``,
    `Paket: *${pkg.name}*`,
    `Server: *${node.name || node.id}*`,
    ``,
    `Silakan pilih software/egg yang ingin diinstall:`,
  ].join("\n")

  const rows = eggs.map((egg, i) => {
    const desc = egg.description ? `\n${egg.description}` : ""
    return [
      `${usedPrefix}orderpanel ${pkg.id}|${node.id}|${egg.id}`,
      (i + 1).toString(),
      `${egg.name || egg.id}${desc}`,
    ]
  })

  return await conn.textList(m.chat, caption, false, rows, m)
}

const showInputPrompt = async (conn, m, usedPrefix, pkg, node, egg) => {
  const inputPrompt = [
    `*FORM PEMESANAN SERVER*`,
    ``,
    `Paket: *${pkg.name}* (Rp ${toRupiah(pkg.price)})`,
    `Server: *${node.name || node.id}*`,
    `Egg: *${egg.name || egg.id}*`,
    ``,
    `Silakan balas pesan ini dengan format:`,
    `*NamaServer|Email*`,
    ``,
    `Contoh: *Server Saya|user@gmail.com*`,
  ].join("\n")

  return await conn.textInput(m.chat, inputPrompt, false, `${usedPrefix}orderpanel ${pkg.id}|${node.id}|${egg.id}|INPUT`, m)
}

const showOrderConfirmation = async (conn, m, usedPrefix, pkg, serverName, email, nodeName, eggName, senderKey) => {
  const code = `panel_${pkg.id}`
  const targetNumber = senderKey.split("@")[0]
  const panelUrl = global.config.panel
  const caption = [
    `*KONFIRMASI PEMESANAN SERVER*`,
    ``,
    `Paket: *${pkg.name}*`,
    `RAM: *${pkg.specs?.ram || "-"}* | CPU: *${pkg.specs?.cpu || "-"}* | Disk: *${pkg.specs?.disk || "-"}*`,
    `Server Node: *${nodeName}*`,
    `Egg Software: *${eggName}*`,
    `Nama Server: *${serverName}*`,
    `Email Klien: *${email}*`,
    `Durasi: *1 Bulan*`,
    `Total Harga: *Rp ${toRupiah(pkg.price)}*`,
    `Link Panel: *${panelUrl}*`,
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
        `${pkg.name} (${pkg.specs?.ram || "-"}) - Rp ${toRupiah(pkg.price)} [${stockText}]`,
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

  const nodes = Array.isArray(pkg.availableNodes) ? pkg.availableNodes : []
  if (nodes.length === 0) {
    return m.reply("Konfigurasi server/node untuk paket ini belum tersedia. Silakan pilih paket lainnya.")
  }

  if (parts.length === 1) {
    return await showNodeSelection(conn, m, usedPrefix, pkg, nodes)
  }

  const nodeId = parts[1]
  const node = nodes.find((n) => n.id === nodeId)
  if (!node) {
    return m.reply("Server/node yang dipilih tidak valid. Silakan ulangi pemilihan paket.")
  }

  const eggRes = await getEggs(node.id, pkg.id)
  const eggs = eggRes?.success && Array.isArray(eggRes.data) && eggRes.data.length > 0
    ? eggRes.data
    : (Array.isArray(pkg.availableEggs) ? pkg.availableEggs : [])

  if (eggs.length === 0) {
    return m.reply("Konfigurasi egg/software untuk server ini belum tersedia. Silakan pilih server lain.")
  }

  if (parts.length === 2) {
    return await showEggSelection(conn, m, usedPrefix, pkg, node, eggs)
  }

  const eggId = parts[2]
  const egg = eggs.find((e) => e.id === eggId)
  if (!egg) {
    return m.reply("Egg/software yang dipilih tidak valid. Silakan ulangi pemilihan.")
  }

  if (parts.length === 3) {
    return await showInputPrompt(conn, m, usedPrefix, pkg, node, egg)
  }

  const serverName = parts[3]
  const email = (parts[4] || "").toLowerCase()

  if (!serverName || serverName.length < 3) {
    return m.reply("Nama server minimal 3 karakter.")
  }

  if (!isValidEmail(email)) {
    return m.reply("Format email tidak valid. Pastikan alamat email benar.")
  }

  if (!global.db.data.bots.panelOrders) global.db.data.bots.panelOrders = {}
  global.db.data.bots.panelOrders[senderKey] = {
    packageId: pkg.id,
    serverName,
    clientEmail: email,
    clientName: user.registered ? user.name : m.name,
    selectedNodeId: node.id,
    selectedEggId: egg.id,
    durationMonths: 1,
    price: pkg.price,
    packageName: pkg.name,
    nodeName: node.name || node.id,
    eggName: egg.name || egg.id,
  }

  await showOrderConfirmation(conn, m, usedPrefix, pkg, serverName, email, node.name || node.id, egg.name || egg.id, senderKey)
}

handler.help = ["panel", "orderpanel"]
handler.tags = ["topup"]
handler.command = /^(panel|orderpanel|belipanel)$/i
handler.botUtama = true
handler.disabled = !global.features?.panelStore

export default handler
