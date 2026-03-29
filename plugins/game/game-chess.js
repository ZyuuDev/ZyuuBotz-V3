import { Chess } from "chess.js"

const handler = async (m, { conn, args, usedPrefix, command, senderKey }) => {
  const key = m.chat
  if (!conn.chess) conn.chess = {}
  let chessData = conn.chess[key] || {
    chat: null,
    gameData: null,
    status: null,
    fen: null,
    currentTurn: null,
    players: [],
    hasJoined: [],
  }
  conn.chess[key] = chessData
  const { gameData, fen, currentTurn, players, hasJoined } = chessData
  const feature = args[0]?.toLowerCase()

  if (feature === "delete") {
    delete conn.chess[key]
    return conn.reply(m.chat, "🏳️ *Permainan catur dihentikan.*", m)
  }

  if (feature === "create") {
    if (gameData) {
      return conn.reply(m.chat, "⚠️ *Permainan sudah dimulai.*", m)
    }
    chessData.gameData = {
      status: "waiting",
      black: null,
      white: null,
    }
    return conn.textList(
      m.chat,
      "🎮 *Permainan catur dimulai.*\nMenunggu pemain untuk bergabung.",
      false,
      [
        [`${usedPrefix + command} join`, "1", "🙋‍♂️ Bergabung\nIkut dalam permainan catur"],
        [`${usedPrefix + command} delete`, "2", "🏳️ Hentikan Permainan\nBatalkan permainan saat ini"],
      ],
      m
    )
  }

  if (feature === "join") {
    const senderId = senderKey
    if (players.includes(senderId)) {
      return conn.reply(m.chat, "🙅‍♂️ *Anda sudah bergabung dalam permainan ini.*", m)
    }
    if (!gameData || gameData.status !== "waiting") {
      return conn.reply(m.chat, "⚠️ *Tidak ada permainan catur yang sedang menunggu.*", m)
    }
    if (players.length >= 2) {
      return conn.reply(m.chat, "👥 *Pemain sudah mencukupi.*\nPermainan otomatis dimulai.", m)
    }
    players.push(senderId)
    hasJoined.push(senderId)
    if (players.length === 2) {
      gameData.status = "ready"
      const [black, white] = Math.random() < 0.5 ? [players[1], players[0]] : [players[0], players[1]]
      gameData.black = black
      gameData.white = white
      chessData.currentTurn = white
      return conn.textList(
        m.chat,
        `🙌 *Pemain yang telah bergabung:*\n${(await Promise.all(hasJoined.map(async (playerId) => `- ${await conn.tagUser(playerId)}`))).join("\n")}\n\n*Hitam:* ${await conn.tagUser(black)}\n*Putih:* ${await conn.tagUser(white)}\n\nSilakan mulai permainan.`,
        false,
        [
          [`${usedPrefix + command} start`, "1", "▶️ Mulai Game\nMulai permainan sekarang"],
          [`${usedPrefix + command} delete`, "2", "🏳️ Hentikan Permainan\nBatalkan permainan saat ini"],
        ],
        m,
        { mentions: hasJoined }
      )
    } else {
      return conn.textList(
        m.chat,
        "🙋‍♂️ *Anda telah bergabung dalam permainan catur.*\nMenunggu pemain lain untuk bergabung.",
        false,
        [
          [`${usedPrefix + command} join`, "1", "🙋‍♂️ Bergabung\nIkut dalam permainan catur"],
          [`${usedPrefix + command} delete`, "2", "🏳️ Hentikan Permainan\nBatalkan permainan saat ini"],
        ],
        m
      )
    }
  }

  if (feature === "start") {
    if (gameData?.status !== "ready") {
      return conn.reply(m.chat, "⚠️ *Tidak dapat memulai permainan. Tunggu hingga dua pemain bergabung.*", m)
    }
    gameData.status = "playing"
    const senderId = senderKey
    if (players.length === 2) {
      const fen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
      chessData.fen = fen
      const encodedFen = encodeURIComponent(fen)
      const giliran = `🎲 *Giliran:* Putih ${await conn.tagUser(gameData.white)}}`
      const flipParam = senderId === gameData.black ? "" : "&flip=true"
      const flipParam2 = senderId === gameData.black ? "" : "-flip"
      const boardUrl = `https://www.chess.com/dynboard?fen=${encodedFen}&board=graffiti&piece=graffiti&size=3&coordinates=inside${flipParam}`
      try {
        chessData.chat = await conn.sendFile(m.chat, boardUrl, "", giliran, m, false, {
          mentions: [gameData.white],
        })
      } catch (error) {
        const boardUrl2 = `https://chessboardimage.com/${encodedFen + flipParam2}.png`
        chessData.chat = await conn.sendFile(m.chat, boardUrl2, "", giliran, m, false, {
          mentions: [gameData.black],
        })
      }
      return
    } else {
      return conn.textList(
        m.chat,
        "🙋‍♂️ *Anda telah bergabung dalam permainan catur.*\nMenunggu pemain lain untuk bergabung.",
        false,
        [
          [`${usedPrefix + command} join`, "1", "🙋‍♂️ Bergabung\nIkut dalam permainan catur"],
          [`${usedPrefix + command} delete`, "2", "🏳️ Hentikan Permainan\nBatalkan permainan saat ini"],
        ],
        m
      )
    }
  }

  if (args[0] && args[1]) {
    const senderId = senderKey
    if (!gameData || gameData.status !== "playing") {
      return conn.reply(m.chat, "⚠️ *Permainan belum dimulai.*", m)
    }
    if (currentTurn !== senderId) {
      return conn.reply(m.chat, `⏳ *Sekarang giliran ${chessData.currentTurn === gameData.white ? "Putih" : "Hitam"} untuk bergerak.*`, m, {
        contextInfo: {
          mentionedJid: [currentTurn],
        },
      })
    }
    const chess = new Chess(fen)
    if (chess.isCheckmate()) {
      delete conn.chess[key]
      return conn.reply(m.chat, `⚠️ *Game Checkmate.*\n🏳️ *Permainan catur dihentikan.*\n*Pemenang:* ${await conn.tagUser(senderKey)}`, m, {
        contextInfo: {
          mentionedJid: [senderKey],
        },
      })
    }
    if (chess.isDraw()) {
      delete conn.chess[key]
      return conn.reply(m.chat, `⚠️ *Game Draw.*\n🏳️ *Permainan catur dihentikan.*\n*Pemain:* ${(await Promise.all(hasJoined.map(async (playerId) => `- ${await conn.tagUser(playerId)}`))).join("\n")}`, m, {
        contextInfo: {
          mentionedJid: hasJoined,
        },
      })
    }
    const [from, to] = args
    try {
      chess.move({ from, to, promotion: "q" })
    } catch (e) {
      console.log(e)
      return conn.reply(m.chat, "❌ *Langkah tidak valid.*", m)
    }
    chessData.fen = chess.fen()
    const currentTurnIndex = players.indexOf(currentTurn)
    const nextTurnIndex = (currentTurnIndex + 1) % 2
    chessData.currentTurn = players[nextTurnIndex]
    const encodedFen = encodeURIComponent(chess.fen())
    const currentColor = chessData.currentTurn === gameData.white ? "Putih" : "Hitam"
    const giliran = `🎲 *Giliran:* ${currentColor} ${await conn.tagUser(chessData.currentTurn)}\n\n${chess.getComment() || ""}`
    const flipParam = senderId === gameData.black ? "" : "&flip=true"
    const flipParam2 = senderId === gameData.black ? "" : "-flip"
    const boardUrl = `https://www.chess.com/dynboard?fen=${encodedFen}&board=graffiti&piece=graffiti&size=3&coordinates=inside${flipParam}`
    try {
      await conn.sendMessage(m.chat, { delete: chessData.chat.key })
      chessData.chat = await conn.sendFile(m.chat, boardUrl, "", giliran, m, false, {
        mentions: [chessData.currentTurn],
      })
    } catch (error) {
      await conn.sendMessage(m.chat, { delete: chessData.chat.key })
      const boardUrl2 = `https://chessboardimage.com/${encodedFen + flipParam2}.png`
      chessData.chat = await conn.sendFile(m.chat, boardUrl2, "", giliran, m, false, {
        mentions: [chessData.currentTurn],
      })
    }
    chess.deleteComment()
    return
  }

  if (!feature || feature === "help") {
    const lists = []
    let idx = 1

    if (!gameData) {
      lists.push([`${usedPrefix + command} create`, String(idx++), "➕ Buat Permainan\nMulai sesi permainan catur baru"])
    } else if (gameData.status === "waiting") {
      lists.push([`${usedPrefix + command} join`, String(idx++), "🙋‍♂️ Bergabung\nIkut dalam permainan catur"])
      lists.push([`${usedPrefix + command} delete`, String(idx++), "🏳️ Hentikan Permainan\nBatalkan permainan saat ini"])
    } else if (gameData.status === "ready") {
      lists.push([`${usedPrefix + command} start`, String(idx++), "▶️ Mulai Game\nMulai permainan yang sudah penuh"])
      lists.push([`${usedPrefix + command} delete`, String(idx++), "🏳️ Hentikan Permainan\nBatalkan permainan saat ini"])
    } else if (gameData.status === "playing") {
      lists.push([`${usedPrefix + command} delete`, String(idx++), "🏳️ Menyerah / Hentikan\nAkhiri permainan saat ini"])
    }

    const statusText = gameData
      ? `Status: *${gameData.status.toUpperCase()}* | Pemain: *${players.length}/2*`
      : "Status: *Belum ada permainan*"

    return conn.textList(
      m.chat,
      `*♟️ CHESS GAME*\n\n${statusText}\n\n*Cara bermain:*\n> Ketik *${usedPrefix + command} [dari] [ke]* untuk melangkah\n> Contoh: *${usedPrefix + command} e2 e4*\n\n_Pilih menu di bawah:_`,
      false,
      lists,
      m
    )
  }

  return conn.reply(m.chat, `❓ Perintah tidak valid. Gunakan *"${usedPrefix + command}"* untuk melihat menu.`, m)
}

handler.help = ["catur"]
handler.tags = ["game"]
handler.command = /^(chess|catur)$/i
handler.game = true
export default handler
