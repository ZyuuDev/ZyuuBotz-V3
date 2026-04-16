import moment from "moment-timezone"
import chartImage from "../../lib/chart.js"
import fs from "fs"
import { toRupiah, wish, capitalize } from "../../lib/func.js"

let handler = async (m, { senderKey, conn, usedPrefix, command, args }) => {
  let bot = global.db.data.bots
  let user = global.db.data.users[senderKey]
  let name = await conn.getName(senderKey)
  let emot = (v) => global.rpg.emoticon(v)

  let saham = Object.entries(bot.saham.item)
    .filter(([key, val]) => !val.suspend)
    .sort((a, b) => {
      let totalA = a[1].marketcap * a[1].harga
      let totalB = b[1].marketcap * b[1].harga
      return totalB - totalA
    })

  let cap = `
*Market Bot ${conn.user.name}*

${saham
  .map((v, i) => {
    let hargaSebelumnya = v[1].hargaBefore
    let hargaSekarang = v[1].harga
    let keuntungan = ((hargaSekarang - hargaSebelumnya) / hargaSebelumnya) * 100
    let update = hargaSekarang - hargaSebelumnya

    return `
*${i + 1}.* ${v[1].symbol} ${v[1].name}
Harga: ${toRupiah(hargaSekarang)}
Update: ${update > 0 ? `+${toRupiah(update)}` : toRupiah(update)} (${keuntungan.toFixed(2)}%)
Market Cap: ${toRupiah(v[1].marketcap * hargaSekarang)}
Harga Per/Lot : ${toRupiah(v[1].harga * 100)}
`.trim()
  })
  .join("\n\n")}

Contoh Penggunaan:
> Untuk Membeli Saham
> ${usedPrefix}saham-buy bitcoin 1
> Untuk Menjual Saham
> ${usedPrefix}saham-sell bitcoin 1
`.trim()

  let commands = (command.split("-")[1] || "").toLowerCase()
  let coinName = (args[0] || "").toLowerCase()

  // Chart/candle without coin name — show coin selection list
  if ((commands === "chart" || commands === "candle") && !coinName) {
    const list = saham.map((v, i) => [
      `${usedPrefix}${command} ${v[0]}`,
      (i + 1).toString(),
      `${v[1].symbol} ${v[1].name}\nHarga: ${toRupiah(v[1].harga)}\nHarga Per/Lot: ${toRupiah(v[1].harga * 100)}`,
    ])
    return conn.textList(m.chat, `*Saham Chart*\n\nSilakan pilih saham untuk melihat grafik:`, false, list, m)
  }

  if (!coinName || !commands) {
    return conn.adReply(m.chat, cap, `Halo ${name}, ${wish()}`, global.config.watermark, fs.readFileSync("./media/chart.jpg"), global.config.website, m)
  }

  let coinEntry = Object.entries(bot.saham.item).find(([key, val]) => (val.name.toLowerCase() === coinName || key === coinName) && !val.suspend)

  if (!coinEntry) {
    return m.reply(`Nama koin tidak ditemukan!\n*List koin:* \n\n${saham.map((v) => `*•* ${v[1].name}`).join("\n")}`)
  }

  let [coinKey, coinData] = coinEntry
  let { harga } = coinData

  if (!user.saham[coinKey]) {
    user.saham[coinKey] = { harga: 0, stock: 0 }
  }

  let total = parseInt(args[1])
  if (isNaN(total) || total < 1) total = 1

  switch (commands) {
    case "buy": {
      let price = harga * total * 100
      if (price > user.bank) return m.reply("Saldo bank kamu kurang untuk membeli koin ini")

      let average = await calculateAverage(user.saham[coinKey].harga, user.saham[coinKey].stock, harga, total)
      user.bank -= price
      user.saham[coinKey].stock += total * 100
      user.saham[coinKey].harga = average

      coinData.marketcap += total * 100
      coinData.volumeBuy += total * 100
      coinData.trade.push({ user: senderKey, total, type: "buy" })

      m.reply(`Berhasil membeli ${total} lot ${capitalize(coinKey)} ${coinData.symbol} seharga ${toRupiah(price)} Bank ${emot("bank")}`)
      break
    }
    case "sell": {
      if (user.saham[coinKey].stock < total * 100) {
        return m.reply(`Kamu hanya memiliki ${user.saham[coinKey].stock} ${capitalize(coinKey)} ${coinData.symbol}`)
      }

      let price = harga * total * 100
      if (user.fullatm < user.bank + price) {
        return m.reply("Kapasitas Bank kamu telah penuh, silakan upgrade terlebih dahulu!")
      }

      user.bank += price
      user.saham[coinKey].stock -= total * 100
      // Tidak perlu update average saat jual

      coinData.marketcap -= total * 100
      coinData.volumeSell += total * 100
      coinData.trade.push({ user: senderKey, total, type: "sell" })

      m.reply(`Berhasil menjual ${total} lot ${capitalize(coinKey)} ${coinData.symbol} seharga ${toRupiah(price)} Bank ${emot("bank")}`)
      break
    }
    case "history": {
      let tradeData = [...coinData.trade].reverse().slice(0, 19)
      let footer = `${coinData.name} Trade History\n\n`
      let historyLines = await Promise.all(
        tradeData.map(async (v) => {
          let username = (await conn.getName(v.user)).slice(0, 5)
          let action = v.type === "buy" ? "_Membeli_" : "_Menjual_"
          return `> (${username}..) ${action} *${v.total}* ${coinData.symbol} ${coinData.name}`
        }),
      )
      let cap = historyLines.join("\n")
      m.reply(footer + cap)
      break
    }
    case "chart":
    case "candle": {
      const rangeOptions = ["today", "3d", "7d", "30d", "all"]

      if (!args[1]) {
        const list = rangeOptions.map((v, i) => [
          `${usedPrefix}${command} ${coinKey} ${v}`,
          (i + 1).toString(),
          `${capitalize(v)}`,
        ])
        return conn.textList(m.chat, `*${coinData.symbol} ${coinData.name}*\n\nSilakan pilih rentang waktu untuk grafik:`, false, list, m)
      }

      const range = rangeOptions.includes(args[1].toLowerCase()) ? args[1].toLowerCase() : "all"
      const filteredData = filterTimestampData(coinData.chart, range)
      const cleanedData = filterSameValues(filteredData)

      if (Object.keys(cleanedData).length === 0) return m.reply(`Tidak ada data untuk rentang waktu "${range}".`)

      const chartPoints = Object.values(cleanedData).flat()

      const caption = `
Harga ${capitalize(range)} :
Open   : ${toRupiah(coinData.open)}
Highest: ${toRupiah(coinData.high)}
Lowest : ${toRupiah(coinData.low)}
Close  : ${toRupiah(coinData.harga)}
`.trim()

      try {
        const chart = await chartImage(chartPoints)
        await conn.sendFile(m.chat, chart, null, caption, m)
      } catch (e) {
        m.reply(`Terjadi kesalahan saat membuat grafik: ${e.message}`)
      }
      break
    }

    default:
      return m.reply("Perintah tidak dikenali!")
  }
}

handler.help = ["saham"]
handler.tags = ["rpg"]
handler.command = /^((saham)(-buy|-sell|-history|-chart|-candle)?)$/i
handler.rpg = true
handler.group = true
export default handler

async function calculateAverage(hargaOld, stockOld, hargaBaru, stockBaru) {
  let totalBiaya = hargaOld * stockOld + hargaBaru * stockBaru
  let totalStock = stockOld + stockBaru
  return totalStock === 0 ? 0 : totalBiaya / totalStock
}

function filterTimestampData(data, range = "all") {
  const now = Date.now()
  let startTime = 0

  switch (range) {
    case "today": {
      const startOfDay = new Date()
      startOfDay.setHours(0, 0, 0, 0)
      startTime = startOfDay.getTime()
      break
    }
    case "3d":
      startTime = now - 3 * 24 * 60 * 60 * 1000
      break
    case "7d":
      startTime = now - 7 * 24 * 60 * 60 * 1000
      break
    case "30d":
      startTime = now - 30 * 24 * 60 * 60 * 1000
      break
    case "all":
    default:
      startTime = 0
      break
  }

  const result = {}
  for (const [key, value] of Object.entries(data)) {
    const t = Number(key)
    if (range === "all" || (t >= startTime && t <= now)) {
      result[key] = value
    }
  }

  return result
}

function filterSameValues(data) {
  const result = {}

  for (const [key, arr] of Object.entries(data)) {
    if (Array.isArray(arr) && !arr.every((v) => v === arr[0])) {
      result[key] = arr
    }
  }

  return result
}
