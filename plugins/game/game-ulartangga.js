import GameSession from "../../lib/ulartangga.js"

let handler = async (m, { args, conn, usedPrefix, command, senderKey }) => {
  const sessions = (conn.ulartangga_ = conn.ulartangga_ || {})
  const sessionId = m.chat
  const session = sessions[sessionId] || (sessions[sessionId] = new GameSession(sessionId, conn))
  const game = session.game
  const isStarted = game.isGameStarted()

  const prefix = usedPrefix + command

  switch (args[0]?.toLowerCase()) {
    case "join":
      if (isStarted) return m.reply("🛑 *Permainan sudah dimulai.*\nTidak dapat bergabung.")
      const joinSuccess = game.addPlayer(senderKey)
      if (joinSuccess) {
        if (game.players.length >= 2) {
            const listReady = [
                [`${prefix} start`, "1", "▶️ Start Game\nMulai permainan sekarang"],
                [`${prefix} reset`, "2", "🏳️ Reset Game\nReset sesi permainan"]
            ]
            return conn.textList(m.chat, `🙌 *Pemain mencukupi.*\n${game.formatPlayerName(game.players[0])} vs ${game.formatPlayerName(game.players[1])}\n\nSilakan mulai permainan.`, false, listReady, m, { mentions: game.players })
        } else {
            const listWait = [
                [`${prefix} join`, "1", "🙋‍♂️ Join Game\nIkut dalam permainan"],
                [`${prefix} reset`, "2", "🏳️ Reset Game\nBatalkan sesi ini"]
            ]
            return conn.textList(m.chat, `👋 ${game.formatPlayerName(senderKey)} *bergabung.*\nMenunggu pemain lain untuk bergabung. (${game.players.length}/2)`, false, listWait, m, { mentions: [senderKey] })
        }
      } else {
        return m.reply("*Anda sudah bergabung atau permainan sudah penuh.*\nTidak dapat bergabung.")
      }

    case "start":
      if (isStarted) return m.reply("🛑 *Permainan sudah dimulai.*\nTidak dapat memulai ulang.")
      if (game.players.length >= 2) {
        await game.startGame(m, game.players[0], game.players[1], prefix)
      } else {
        const listFail = [
            [`${prefix} join`, "1", "🙋‍♂️ Join Game\nBergabung ke permainan"],
            [`${prefix} reset`, "2", "🏳️ Reset Game\nReset sesi permainan"]
        ]
        return conn.textList(m.chat, "👥 *Tidak cukup pemain untuk memulai permainan.*\nDiperlukan minimal 2 pemain.", false, listFail, m)
      }
      break

    case "roll":
      if (!isStarted) return m.reply("🛑 *Permainan belum dimulai.*\nGunakan menu untuk memulai.")
      const currentPlayer = game.players[game.currentPlayerIndex]
      if (senderKey !== currentPlayer) {
        return m.reply(`🕒 *Bukan giliranmu.* \n\nSekarang giliran ${game.formatPlayerName(currentPlayer)}`, null, { mentions: [currentPlayer] })
      }
      await game.playTurn(m, currentPlayer, prefix)
      break

    case "reset":
      game.resetSession()
      delete sessions[sessionId]
      return m.reply("🔄 *Sesi permainan direset.*")

    default: {
      const caption = `🎲🐍 *Permainan Ular Tangga* 🐍🎲\n\nPermainan klasik Ular Tangga! Lempar dadu, naik tangga, dan hindari ular. Pemain pertama yang mencapai kotak 100 menang!\n\n_${isStarted ? "⚠️ Permainan sedang berlangsung" : `Butuh 2 pemain untuk bermain. ${game.players.length}/2 bergabung.`}_`
      
      const list = []
      let idx = 1
      if (!isStarted) {
         if (game.players.length < 2) {
             list.push([`${prefix} join`, String(idx++), "🙋‍♂️ Join Game\nBergabung ke permainan"])
         } else {
             list.push([`${prefix} start`, String(idx++), "▶️ Start Game\nMulai permainan"])
         }
         if (game.players.length > 0) list.push([`${prefix} reset`, String(idx++), "🏳️ Reset Game\nReset sesi permainan"])
      } else {
         list.push([`${prefix} roll`, String(idx++), "🎲 Lempar Dadu\nMenggulingkan dadu"])
         list.push([`${prefix} reset`, String(idx++), "🏳️ Reset Game\nReset permainan ini"])
      }

      await conn.textList(m.chat, caption, false, list.length ? list : [[`${prefix} join`, "1", "Join Game"]], m)
      break
    }
  }
}

handler.help = ["ulartangga"]
handler.tags = ["game"]
handler.command = /^(ular(tangga)?|ladders|snak(e)?)$/i
handler.game = true
export default handler