import { playerOnGame, playerOnRoom, dataPlayer, getPlayerById2, killWerewolf, dreamySeer, sorcerer, protectGuardian, sesi } from "../../lib/werewolf.js"

const ROLE_COMMAND_MAP = {
  kill: "werewolf",
  dreamy: "seer",
  deff: "guardian",
  sorcerer: "sorcerer",
}

const buildPlayerList = (players, commandPrefix, excludeSelf = null) => players.filter((p) => !p.isdead && p.id !== excludeSelf).map((p) => [`.wwpc ${commandPrefix} ${p.number}`, p.number.toString(), `Player ${p.number}`])

function resolveWerewolfSender(rawSender, ww) {
  if (playerOnGame(rawSender, ww)) return rawSender
  const user = global.db.data.users[rawSender]
  if (user?.lid && playerOnGame(user.lid, ww)) return user.lid
  return rawSender
}

let handler = async (m, { conn, command, usedPrefix, args }) => {
  const sender = resolveWerewolfSender(m.sender, conn.werewolf || {})
  conn.werewolf = conn.werewolf || {}
  const ww = conn.werewolf
  const value = (args[0] || "").toLowerCase()
  const target = args[1]

  if (playerOnGame(sender, ww) === false) return m.reply("Kamu tidak dalam sesi game")

  const playerData = dataPlayer(sender, ww)
  if (!playerData) return m.reply("Data player tidak ditemukan")
  if (playerData.status === true) return m.reply("Skill telah digunakan, skill hanya bisa digunakan sekali setiap malam")
  if (playerData.isdead === true) return m.reply("Kamu sudah mati")

  const expectedRole = ROLE_COMMAND_MAP[value]
  if (!expectedRole) return m.reply(`Subcommand tidak dikenal. Gunakan: kill, dreamy, deff, atau sorcerer`)

  if (playerData.role !== expectedRole) return m.reply("Peran ini bukan untuk kamu")

  const room = sesi(playerData.sesi, ww)
  if (!room) return m.reply("Sesi permainan tidak ditemukan")

  // If no target provided → show interactive player list
  if (!target) {
    const list = buildPlayerList(room.player, value, sender)
    return await conn.textList(sender, `Pilih player target untuk skill *${value}*:`, false, list, m)
  }

  if (isNaN(target) || target.length > 2) return m.reply("Gunakan nomor player yang valid")

  const byId = getPlayerById2(sender, parseInt(target), ww)
  if (!byId) return m.reply("Player tidak terdaftar")
  if (byId.db.isdead === true) return m.reply("Player sudah mati")
  if (byId.db.id === sender) return m.reply("Tidak bisa menggunakan skill untuk diri sendiri")

  if (value === "kill") {
    return m.reply(`✅ Berhasil membunuh player ${parseInt(target)}`).then(() => {
      playerData.status = true
      killWerewolf(sender, parseInt(target), ww)
    })
  }

  if (value === "dreamy") {
    const dreamy = dreamySeer(sender, parseInt(target), ww)
    return m.reply(`🔍 Player ${target} adalah *${dreamy}*`).then(() => {
      playerData.status = true
    })
  }

  if (value === "deff") {
    return m.reply(`🛡️ Berhasil melindungi player ${target}`).then(() => {
      protectGuardian(sender, parseInt(target), ww)
      playerData.status = true
    })
  }

  if (value === "sorcerer") {
    const sorker = sorcerer(sender, parseInt(target), ww)
    return m.reply(`🔮 Player ${target} adalah *${sorker}*`).then(() => {
      playerData.status = true
    })
  }
}

handler.command = /^((ww|werewolf)pc)$/i
handler.private = true
export default handler
