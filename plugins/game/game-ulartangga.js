import GameSession from "../../lib/ulartangga.js"

let handler = async (m, { args, conn, usedPrefix, command, senderKey }) => {
  const sessions = (conn.ulartangga_ = conn.ulartangga_ || {})
  const sessionId = m.chat
  const session = sessions[sessionId] || (sessions[sessionId] = new GameSession(sessionId, conn))
  const game = session.game
  const isStarted = game.isGameStarted()

  switch (args[0]) {
    case "join":
      if (isStarted) return m.reply("🛑 *Permainan sudah dimulai.*\nTidak dapat bergabung.")
      const joinSuccess = game.addPlayer(senderKey)
      joinSuccess
        ? m.reply(`👋 ${game.formatPlayerName(senderKey)} *bergabung ke dalam permainan.*`, null, { mentions: [senderKey] })
        : m.reply("*Anda sudah bergabung atau permainan sudah penuh.*\nTidak dapat bergabung.")
      break

    case "start":
      if (isStarted) return m.reply("🛑 *Permainan sudah dimulai.*\nTidak dapat memulai ulang.")
      if (game.players.length >= 2) {
        await game.startGame(m, game.players[0], game.players[1])
      } else {
        await m.reply("👥 *Tidak cukup pemain untuk memulai permainan.*\nDiperlukan minimal 2 pemain.")
      }
      break

    case "roll":
      if (!isStarted) return m.reply("🛑 *Permainan belum dimulai.*\nGunakan menu untuk memulai.")
      const currentPlayer = game.players[game.currentPlayerIndex]
      if (senderKey !== currentPlayer) {
        return m.reply(`🕒 *Bukan giliranmu.* \n\nSekarang giliran ${game.formatPlayerName(currentPlayer)}`, null, { mentions: [currentPlayer] })
      }
      await game.playTurn(m, currentPlayer)
      break

    case "reset":
      game.resetSession()
      delete sessions[sessionId]
      await m.reply("🔄 *Sesi permainan direset.*")
      break

    default: {
      const prefix = usedPrefix + command
      const caption = `🎲🐍 *Permainan Ular Tangga* 🐍🎲\n\nPermainan klasik Ular Tangga! Lempar dadu, naik tangga, dan hindari ular. Pemain pertama yang mencapai kotak 100 menang!\n\n_${isStarted ? "⚠️ Permainan sedang berlangsung" : `Butuh 2 pemain untuk bermain. ${game.players.length}/2 bergabung.`}_`
      const list = [
        [`${prefix} join`, "1", "Join Game\nBergabung ke dalam permainan"],
        [`${prefix} start`, "2", "Start Game\nMulai permainan"],
        [`${prefix} roll`, "3", "Roll Dice\nLempar dadu untuk bergerak"],
        [`${prefix} reset`, "4", "Reset Game\nReset sesi permainan"],
      ]
      await conn.textList(m.chat, caption, false, list, m)
      break
    }
  }
}

handler.help = ["ulartangga"]
handler.tags = ["game"]
handler.command = /^(ular(tangga)?|ladders|snak(e)?)$/i
handler.game = true
export default handler