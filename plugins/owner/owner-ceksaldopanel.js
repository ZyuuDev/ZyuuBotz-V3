import { getProfile, listServers } from "../../lib/panel.js"
import { toRupiah } from "../../lib/func.js"

let handler = async (m) => {
  const profileRes = await getProfile()
  if (!profileRes.success || !profileRes.data) {
    return m.reply(`Gagal mengambil data profil panel: ${profileRes.message || "Kesalahan API"}`)
  }

  const profile = profileRes.data
  const serversRes = await listServers()
  const totalServers = serversRes.success && Array.isArray(serversRes.data) ? serversRes.data.length : 0

  const lines = [
    `*PROFIL DEVELOPER PANEL STORE*`,
    ``,
    `Nama: *${profile.name || "-"}*`,
    `Email: *${profile.email || "-"}*`,
    `Role: *${profile.role || "-"}*`,
    `Pterodactyl ID: *${profile.pterodactylId || "-"}*`,
    `Sisa Saldo: *Rp ${toRupiah(profile.balance || 0)}*`,
    ``,
    `*INFORMASI KUNCI API:*`,
    `Nama Key: *${profile.apiKey?.name || "-"}*`,
    `Prefix: \`${profile.apiKey?.keyPrefix || "-"}\``,
    `Total Server Aktif: *${totalServers}*`,
  ]

  await m.reply(lines.join("\n").trim())
}

handler.help = ["ceksaldopanel"]
handler.tags = ["owner"]
handler.command = /^(ceksaldopanel|saldopanel)$/i
handler.owner = true
handler.mods = true
handler.platformOnly = true
handler.disabled = !global.features?.panelStore

export default handler
