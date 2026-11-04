import moment from "moment-timezone"

const TIMEZONE = process.env.TIMEZONE || "Asia/Jakarta"
const getPanelUrl = () => global.config.panel

const formatServerCard = (server, index, usedPrefix) => {
  const expiry = server.expiryDate ? moment(server.expiryDate).tz(TIMEZONE).format("DD/MM/YYYY HH:mm") : "-"
  return [
    `*${index + 1}. ${server.name}*`,
    `ID: \`${server.id}\``,
    `Status: *${server.status || "active"}*`,
    `IP: *${server.ip || "-"}*`,
    `Spesifikasi: RAM *${server.specs?.ram || "-"}* | CPU *${server.specs?.cpu || "-"}* | Disk *${server.specs?.disk || "-"}*`,
    `Kedaluwarsa: *${expiry}*`,
    `Kontrol: *${usedPrefix}panelpower ${server.id} restart*`,
    `Perpanjang: *${usedPrefix}perpanjangpanel ${server.id}*`,
  ].join("\n")
}

let handler = async (m, { user, usedPrefix, text }) => {
  const servers = user.servers || []
  if (servers.length === 0) {
    return m.reply(`Anda belum memiliki server Pterodactyl aktif.\nKetik *${usedPrefix}panel* untuk melihat katalog dan memesan server.`)
  }

  const panelUrl = getPanelUrl()

  if (text) {
    const target = servers.find((s) => s.id === text.trim() || s.pterodactylIdentifier === text.trim())
    if (!target) {
      return m.reply(`Server dengan ID *${text.trim()}* tidak ditemukan pada daftar server Anda.`)
    }
    const card = formatServerCard(target, 0, usedPrefix)
    return m.reply(`*DETAIL SERVER PTERODACTYL*\n\n${card}\n\nLink Panel: *${panelUrl}*`)
  }

  const listCards = servers.map((s, i) => formatServerCard(s, i, usedPrefix)).join("\n\n──────────────────\n\n")
  const message = [
    `*DAFTAR SERVER PTERODACTYL ANDA*`,
    `Total Server: *${servers.length}*`,
    ``,
    listCards,
    ``,
    `_Panel URL: ${panelUrl}_`,
  ].join("\n")

  await m.reply(message)
}

handler.help = ["myserver", "panelku"]
handler.tags = ["topup"]
handler.command = /^(myserver|panelku|serverku)$/i
handler.disabled = !global.features?.panelStore

export default handler
