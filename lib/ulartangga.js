import { Jimp } from "jimp"
import axios from "axios"

class GameSession {
  constructor(id, sMsg) {
    this.id = id
    this.game = new SnakeAndLadderGame(sMsg)
  }
}

class SnakeAndLadderGame {
  constructor(sMsg) {
    this.sendMsg = sMsg
    this.players = []
    this.boardSize = 100
    this.snakesAndLadders = [
      {
        start: 29,
        end: 7,
      },
      {
        start: 24,
        end: 12,
      },
      {
        start: 15,
        end: 37,
      },
      {
        start: 23,
        end: 41,
      },
      {
        start: 72,
        end: 36,
      },
      {
        start: 49,
        end: 86,
      },
      {
        start: 90,
        end: 56,
      },
      {
        start: 75,
        end: 64,
      },
      {
        start: 74,
        end: 95,
      },
      {
        start: 91,
        end: 72,
      },
      {
        start: 97,
        end: 78,
      },
    ]
    this.currentPositions = {}
    this.currentPlayerIndex = 0
    this.bgImageUrl = "https://i.pinimg.com/originals/2f/68/a7/2f68a7e1eee18556b055418f7305b3c0.jpg"
    this.playerImageUrls = {
      red: "https://i.ibb.co.com/Xk4MwCrq/amongus-red.png",
      green: "https://i.ibb.co.com/chzHXxS9/image-removebg-preview.png",
    }
    this.bgImage = null
    this.playerImages = {
      red: null,
      green: null,
    }
    this.cellWidth = 40
    this.cellHeight = 40
    this.keyId = null
    this.started = false
  }

  initializeGame() {
    this.players.forEach((player) => (this.currentPositions[player] = 1))
    this.currentPlayerIndex = 0
    this.started = true
  }

  rollDice = (num) => Array.from({ length: num }, () => Math.floor(Math.random() * 6) + 1)[Math.floor(Math.random() * num)]

  fetchImage = async (url) => {
    try {
      const response = await axios.get(url, {
        responseType: "arraybuffer",
      })
      return await Jimp.fromBuffer(Buffer.from(response.data, "binary"))
    } catch (error) {
      console.error(`Error fetching image from ${url}:`, error)
      throw error
    }
  }

  getBoardBuffer = async () => {
    const board = Jimp.fromBitmap({
      data: Buffer.alloc(420 * 420 * 4, 0),
      width: 420,
      height: 420,
    })
    const bg = this.bgImage.clone().resize({ w: 420, h: 420 })
    board.composite(bg, 0, 0)

    for (const player of this.players) {
      const { x, y } = this.calculatePlayerPosition(player)
      board.composite(await this.getPlayerImage(player), x, y)
    }

    return board.getBuffer("image/png")
  }

  calculatePlayerPosition = (player) => {
    const playerPosition = this.currentPositions[player]
    const row = 9 - Math.floor((playerPosition - 1) / 10)
    const col = (playerPosition - 1) % 10
    const x = col * this.cellWidth + 10
    const y = row * this.cellHeight + 10
    return { x, y }
  }

  getPlayerImage = async (player) => {
    const color = this.getPlayerColor(player)

    if (!this.playerImages[color]) {
      try {
        const image = await this.fetchImage(this.playerImageUrls[color])
        this.playerImages[color] = image
      } catch (error) {
        console.error(`Error fetching image for ${color} player:`, error)
        throw error
      }
    }

    return this.playerImages[color].clone().resize({ w: this.cellWidth, h: this.cellHeight })
  }

  getPlayerColor = (player) => (player === this.players[0] ? "red" : "green")

  startGame = async (m, player1Name, player2Name, prefix) => {
    this.players = [player1Name, player2Name]
    await m.reply(`🐍🎲 *Selamat datang di Permainan Ular Tangga!* 🎲🐍 \n\n${this.formatPlayerName(player1Name)} *vs* ${this.formatPlayerName(player2Name)}`, null, { mentions: [player1Name, player2Name] })
    await this.initializeGame()

    if (!this.bgImage) this.bgImage = await this.fetchImage(this.bgImageUrl)

    const boardBuffer = await this.getBoardBuffer()
    const sendMsg = this.sendMsg
    
    const caption = `🕒 giliran ${this.formatPlayerName(this.players[this.currentPlayerIndex])} untuk melempar dadu.`
    const list = [
        [`${prefix} roll`, "1", "🎲 Lempar Dadu\nMengundi angka dadu 1-6"],
        [`${prefix} reset`, "2", "🏳️ Menyerah / Reset\nBatalkan permainan saat ini"]
    ]
    const sentMsg = await sendMsg.textList(m.chat, caption, boardBuffer, list, m, { mentions: [this.players[this.currentPlayerIndex]] })
    this.keyId = sentMsg?.key ? sentMsg.key : { remoteJid: m.chat, fromMe: true, id: sentMsg }
  }

  formatPlayerName = (player) => {
    const color = this.getPlayerColor(player)
    return `@${player.split("@")[0]} ( ${color.charAt(0).toUpperCase() + color.slice(1)} )`
  }

  playTurn = async (m, player, prefix) => {
    if (player !== this.players[this.currentPlayerIndex])
      return m.reply(`🕒 *Bukan giliranmu.* \n\nSekarang giliran ${this.formatPlayerName(this.players[this.currentPlayerIndex])}`, null, {
        mentions: [this.players[this.currentPlayerIndex]],
      })

    const diceRoll = this.rollDice(6)
    let msgText = `🎲 ${this.formatPlayerName(player)} *melempar dadu.*\n\n  - Dadu: *${diceRoll}*\n  - Dari kotak: *${this.currentPositions[player]}*\n  - Ke kotak: *${this.currentPositions[player] + diceRoll}*\n\n`

    const currentPosition = this.currentPositions[player]
    let newPosition = currentPosition + diceRoll

    for (const otherPlayer of this.players) {
      if (otherPlayer !== player && this.currentPositions[otherPlayer] === newPosition) {
        msgText += `😱 *Oh tidak!* ${this.formatPlayerName(player)} *menginjak posisi* ${this.formatPlayerName(otherPlayer)}\n*Kembali ke awal cell.*\n\n`
        newPosition = 1
      }
    }

    if (newPosition <= this.boardSize) {
      const checkSnakeOrLadder = this.snakesAndLadders.find((s) => s.start === newPosition)

      if (checkSnakeOrLadder) {
        const action = checkSnakeOrLadder.end < checkSnakeOrLadder.start ? "Mundur" : "Maju"
        msgText += `🐍 ${this.formatPlayerName(player)} menemukan *${action === "Mundur" ? "ular" : "tangga"}!*\n*${action}* ke kotak *${checkSnakeOrLadder.end}*\n\n`
        this.currentPositions[player] = checkSnakeOrLadder.end
      } else {
        this.currentPositions[player] = newPosition
      }

      if (this.currentPositions[player] === this.boardSize) {
        msgText += `🎉 ${this.formatPlayerName(player)} menang!\n*Selamat!*\n`
        await m.reply(msgText, null, { mentions: this.players })
        this.resetSession()
        return
      }

      if (diceRoll !== 6) {
        this.currentPlayerIndex = 1 - this.currentPlayerIndex
      } else {
        msgText += "🎲 *Anda mendapat 6*\nJadi giliran Anda masih berlanjut.\n\n"
      }
    } else {
      msgText += "🔄 Melebihi batas kotak, posisi direset dan giliran beralih ke pemain berikutnya.\n\n"
      this.currentPositions[player] = 1
      this.currentPlayerIndex = 1 - this.currentPlayerIndex
    }

    const boardBuffer = await this.getBoardBuffer()
    const sendMsg = this.sendMsg
    try {
        await sendMsg.sendMessage(m.chat, { delete: this.keyId })
    } catch {}

    msgText += `🕒 Sekarang giliran ${this.formatPlayerName(this.players[this.currentPlayerIndex])}`
    
    const list = [
        [`${prefix} roll`, "1", "🎲 Lempar Dadu\nMenggulingkan dadu ke papan"],
        [`${prefix} reset`, "2", "🏳️ Menyerah / Reset\nAkhiri permainan saat ini"]
    ]
    const sentMsg = await sendMsg.textList(m.chat, msgText.trim(), boardBuffer, list, m, { mentions: this.players })
    this.keyId = sentMsg?.key ? sentMsg.key : { remoteJid: m.chat, fromMe: true, id: sentMsg }
  }

  addPlayer = (player) => this.players.length < 2 && !this.players.includes(player) && player !== "" && (this.players.push(player), true)

  resetSession = () => {
    this.players = []
    this.currentPositions = {}
    this.currentPlayerIndex = 0
    this.started = false
  }

  isGameStarted = () => this.started
}

export default GameSession
