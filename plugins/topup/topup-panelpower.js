import { setPowerAction } from "../../lib/panel.js"

const VALID_ACTIONS = ["start", "stop", "restart", "kill"]

let handler = async (m, { args, user, usedPrefix, command, isOwner, isMods }) => {
  if (args.length < 2) {
    const guide = [
      `Format perintah salah!`,
      ``,
      `Gunakan: *${usedPrefix + command} <serverId> <action>*`,
      `Pilihan action: *${VALID_ACTIONS.join(", ")}*`,
      ``,
      `Contoh: *${usedPrefix + command} SRV-7A1B2C3D restart*`,
    ].join("\n")
    return m.reply(guide)
  }

  const serverId = args[0].trim()
  const action = args[1].toLowerCase().trim()

  if (!VALID_ACTIONS.includes(action)) {
    return m.reply(`Aksi tidak valid. Pilihan yang tersedia: *${VALID_ACTIONS.join(", ")}*`)
  }

  const userServers = user.servers || []
  const isServerOwner = userServers.some((s) => s.id === serverId || s.pterodactylIdentifier === serverId)

  if (!isServerOwner && !isOwner && !isMods) {
    return m.reply("Anda tidak memiliki akses kontrol untuk server tersebut.")
  }

  const res = await setPowerAction(serverId, action)
  if (!res.success) {
    return m.reply(`Gagal mengirimkan aksi daya: ${res.message || "Terjadi kesalahan pada panel"}`)
  }

  await m.reply(`Sinyal daya *${action.toUpperCase()}* berhasil dikirimkan ke server *${serverId}*.`)
}

handler.help = ["panelpower"]
handler.tags = ["topup"]
handler.command = /^(panelpower|powerpanel)$/i
handler.disabled = !global.features?.panelStore

export default handler
