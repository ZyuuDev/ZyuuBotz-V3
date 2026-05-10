import chartImage from "../../lib/chart.js"
import fs from "fs"
import { toRupiah, wish, capitalize, getAdReply } from "../../lib/func.js"

let handler = async (m, { senderKey, conn, usedPrefix, command, args }) => {
  let bot = global.db.data.bots
  let user = global.db.data.users[senderKey]
  let name = await conn.getName(senderKey)
  let emot = (v) => global.rpg.emoticon(v)

  let invest = Object.entries(bot.invest.item)
    .filter(([key, val]) => !val.suspend)
    .sort((a, b) => {
      let totalA = a[1].marketcap * a[1].harga
      let totalB = b[1].marketcap * b[1].harga
      return totalB - totalA
    })

  let cap = `
*Market Bot ${conn.user.name}*

${invest
  .map((v, i) => {
    let hargaSebelumnya = v[1].hargaBefore
    let hargaSekarang = v[1].harga
    let keuntungan = ((hargaSekarang - hargaSebelumnya) / hargaSebelumnya) * 100
    let update = hargaSekarang - hargaSebelumnya
    let araP = hargaSebelumnya < 200 ? 0.35 : hargaSebelumnya <= 5000 ? 0.25 : 0.20
    let ara = Math.round(hargaSebelumnya * (1 + araP))
    let arb = Math.max(1, Math.round(hargaSebelumnya * (1 - araP)))
    let lock = v[1].lockStatus === "LOCK_ARA" ? " 🔒 ARA" : v[1].lockStatus === "LOCK_ARB" ? " 🔒 ARB" : ""

    return `
*${i + 1}.* ${v[1].symbol} ${v[1].name}${lock}
Harga: ${toRupiah(hargaSekarang)}
Update: ${update > 0 ? `+${toRupiah(update)}` : toRupiah(update)} (${keuntungan.toFixed(2)}%)
ARA: ${toRupiah(ara)} | ARB: ${toRupiah(arb)}
Market Cap: ${toRupiah(v[1].marketcap * hargaSekarang)}
`.trim()
  })
  .join("\n\n")}
`.trim()

  let commands = (command.split("-")[1] || "").toLowerCase()
  let coinName = (args[0] || "").toLowerCase()

  // Chart/candle without coin name — show coin selection list
  if ((commands === "chart" || commands === "candle") && !coinName) {
    const list = invest.map((v, i) => [
      `${usedPrefix}${command} ${v[0]}`,
      (i + 1).toString(),
      `${v[1].symbol} ${v[1].name}\nHarga: ${toRupiah(v[1].harga)}`,
    ])
    const contextInfo = await getAdReply(conn, "Crypto Chart", global.config.watermark, "./media/chart.jpg", null, null)
    return conn.textList(m.chat, `*Crypto Chart*\n\nSilakan pilih koin untuk melihat grafik:`, false, list, m, { ...contextInfo })
  }

  // Orderbook without coin name — show coin selection list
  if (commands === "orderbook" && !coinName) {
    const list = invest.map((v, i) => [
      `${usedPrefix}${command} ${v[0]}`,
      (i + 1).toString(),
      `${v[1].symbol} ${v[1].name}\nHarga: ${toRupiah(v[1].harga)}`,
    ])
    const contextInfo = await getAdReply(conn, "Crypto Order Book", global.config.watermark, "./media/chart.jpg", null, null)
    return conn.textList(m.chat, `*Crypto Order Book*\n\nSilakan pilih koin:`, false, list, m, { ...contextInfo })
  }

  // History without coin name — show coin selection list
  if (commands === "history" && !coinName) {
    const list = invest.map((v, i) => [
      `${usedPrefix}${command} ${v[0]}`,
      (i + 1).toString(),
      `${v[1].symbol} ${v[1].name}\nHarga: ${toRupiah(v[1].harga)}`,
    ])
    const contextInfo = await getAdReply(conn, "Crypto Price History", global.config.watermark, "./media/chart.jpg", null, null)
    return conn.textList(m.chat, `*Crypto Price History*\n\nSilakan pilih koin:`, false, list, m, { ...contextInfo })
  }

  if (!coinName || !commands) {
    // Show market list with buttons
    const list = [
      [`${usedPrefix}crypto-chart`, "1", "Lihat Grafik Crypto\nMemunculkan grafik pergerakan harga crypto saat ini"],
      [`${usedPrefix}crypto-orderbook`, "2", "Lihat Order Book\nMengecek daftar antrian orang yang sedang beli dan jual crypto"],
      [`${usedPrefix}crypto-history`, "3", "Lihat Riwayat Harga\nMengecek riwayat naik-turunnya harga crypto"],
    ]
    const contextInfo = await getAdReply(conn, `Market Bot ${conn.user.name}`, global.config.watermark, "./media/chart.jpg", null, null)
    return conn.textList(m.chat, cap, false, list, m, { ...contextInfo })
  }

  let coinEntry = Object.entries(bot.invest.item).find(([key, val]) => (val.name.toLowerCase() === coinName || key === coinName) && !val.suspend)

  if (!coinEntry) {
    return m.reply(`Nama koin tidak ditemukan!\n*List koin:* \n\n${invest.map((v) => `*•* ${v[1].name}`).join("\n")}`)
  }

  let [coinKey, coinData] = coinEntry
  let { harga } = coinData

  if (!user.invest[coinKey]) {
    user.invest[coinKey] = { harga: 0, stock: 0 }
  }

  let total = parseInt(args[1])
  if (isNaN(total) || total < 1) total = 1

  switch (commands) {
    case "buy": {
      let price = harga * total
      if (price > user.bank) return m.reply("Saldo bank kamu kurang untuk membeli koin ini")

      let average = await calculateAverage(user.invest[coinKey].harga, user.invest[coinKey].stock, harga, total)
      user.bank -= price
      user.invest[coinKey].stock += total
      user.invest[coinKey].harga = average

      coinData.marketcap += total
      coinData.volumeBuy += total
      coinData.lastTradeType = "buy"
      coinData.trade.push({ user: senderKey, total, type: "buy" })

      m.reply(`Berhasil membeli ${total} ${capitalize(coinKey)} ${coinData.symbol} seharga ${toRupiah(price)} Bank ${emot("bank")}`)
      break
    }
    case "sell": {
      if (user.invest[coinKey].stock < total) {
        return m.reply(`Kamu hanya memiliki ${user.invest[coinKey].stock} ${capitalize(coinKey)} ${coinData.symbol}`)
      }

      let price = harga * total
      if (user.fullatm < user.bank + price) {
        return m.reply("Kapasitas Bank kamu telah penuh, silakan upgrade terlebih dahulu!")
      }

      user.bank += price
      user.invest[coinKey].stock -= total

      coinData.marketcap -= total
      coinData.volumeSell += total
      coinData.lastTradeType = "sell"
      coinData.trade.push({ user: senderKey, total, type: "sell" })

      m.reply(`Berhasil menjual ${total} ${capitalize(coinKey)} ${coinData.symbol} seharga ${toRupiah(price)} Bank ${emot("bank")}`)
      break
    }
    case "history": {
      const chart = coinData.chart || {}
      const timestamps = Object.keys(chart).map(Number).sort((a, b) => b - a)

      if (timestamps.length === 0) return m.reply("Belum ada data harga.")

      const now = Date.now()
      const periods = [
        { label: "Today", start: new Date(new Date().setHours(0, 0, 0, 0)).getTime() },
        { label: "Yesterday", start: now - 1 * 24 * 60 * 60 * 1000, end: new Date(new Date().setHours(0, 0, 0, 0)).getTime() },
        { label: "3 Days", start: now - 3 * 24 * 60 * 60 * 1000 },
        { label: "7 Days", start: now - 7 * 24 * 60 * 60 * 1000 },
        { label: "30 Days", start: now - 30 * 24 * 60 * 60 * 1000 },
      ]

      let historyLines = []
      for (const period of periods) {
        const relevantKeys = timestamps.filter((t) => t >= period.start && (!period.end || t < period.end))
        if (relevantKeys.length === 0) continue

        const oldestKey = relevantKeys[relevantKeys.length - 1]
        const openPrice = chart[oldestKey][0]
        const closePrice = period.end ? chart[relevantKeys[0]][3] : coinData.harga
        const change = closePrice - openPrice
        const changePct = openPrice > 0 ? ((change / openPrice) * 100).toFixed(2) : "0.00"
        const arrow = change > 0 ? "📈" : change < 0 ? "📉" : "➡️"
        const sign = change > 0 ? "+" : ""

        historyLines.push(`${arrow} *${period.label}:* ${sign}${toRupiah(change)} (${sign}${changePct}%)`)
      }

      const araP = (coinData.hargaBefore || harga) < 200 ? 0.35 : (coinData.hargaBefore || harga) <= 5000 ? 0.25 : 0.20
      const ara = Math.round((coinData.hargaBefore || harga) * (1 + araP))
      const arb = Math.max(1, Math.round((coinData.hargaBefore || harga) * (1 - araP)))

      let caption = `*${coinData.symbol} ${coinData.name} — Price History*

*Harga Sekarang:* ${toRupiah(harga)}
*ARA:* ${toRupiah(ara)} | *ARB:* ${toRupiah(arb)}
${coinData.lockStatus ? `*Status: ${coinData.lockStatus}*` : ""}

${historyLines.join("\n")}

*Open:* ${toRupiah(coinData.open)} | *High:* ${toRupiah(coinData.high)} | *Low:* ${toRupiah(coinData.low)}
*Volume Buy:* ${toRupiah(coinData.volumeBuy)} | *Volume Sell:* ${toRupiah(coinData.volumeSell)}`.trim()

      m.reply(caption)
      break
    }
    case "orderbook": {
      const araP = (coinData.hargaBefore || harga) < 200 ? 0.35 : (coinData.hargaBefore || harga) <= 5000 ? 0.25 : 0.20
      const basePrice = coinData.hargaBefore || harga
      const ara = Math.round(basePrice * (1 + araP))
      const arb = Math.max(1, Math.round(basePrice * (1 - araP)))

      const bidVol = Math.round(coinData.bidVolume || 0)
      const offerVol = Math.round(coinData.offerVolume || 0)
      const totalVol = bidVol + offerVol || 1
      const bidPct = ((bidVol / totalVol) * 100).toFixed(1)
      const offerPct = ((offerVol / totalVol) * 100).toFixed(1)

      const imbalance = totalVol > 0 ? ((bidVol - offerVol) / totalVol) : 0
      let signal = "➡️ Netral"
      if (imbalance > 0.3) signal = "📈 Bullish (Demand Dominan)"
      else if (imbalance > 0.15) signal = "📈 Slight Bullish"
      else if (imbalance < -0.3) signal = "📉 Bearish (Supply Dominan)"
      else if (imbalance < -0.15) signal = "📉 Slight Bearish"

      const lockText = coinData.lockStatus === "LOCK_ARA" ? "\n🔒 *LOCK ARA* — Antrian beli penuh, tidak ada yang jual!" : coinData.lockStatus === "LOCK_ARB" ? "\n🔒 *LOCK ARB* — Antrian jual penuh, tidak ada yang beli!" : ""

      const momentum = typeof coinData.momentum === "number" ? coinData.momentum.toFixed(1) : "0"

      const bidBar = "🟢".repeat(Math.min(10, Math.round((bidVol / totalVol) * 10)))
      const offerBar = "🔴".repeat(Math.min(10, Math.round((offerVol / totalVol) * 10)))

      let caption = `*${coinData.symbol} ${coinData.name} — Order Book*

*Harga:* ${toRupiah(harga)}
*ARA:* ${toRupiah(ara)} | *ARB:* ${toRupiah(arb)}${lockText}

*📗 Bid (Demand):* ${toRupiah(bidVol)} (${bidPct}%)
${bidBar}
*📕 Offer (Supply):* ${toRupiah(offerVol)} (${offerPct}%)
${offerBar}

*Signal:* ${signal}
*Momentum:* ${momentum}
*Last Trade:* ${coinData.lastTradeType ? capitalize(coinData.lastTradeType) : "-"}
*Vol Buy:* ${toRupiah(coinData.volumeBuy || 0)} | *Vol Sell:* ${toRupiah(coinData.volumeSell || 0)}`.trim()

      m.reply(caption)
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
        const contextInfo = await getAdReply(conn, `${coinData.symbol} ${coinData.name}`, global.config.watermark, "./media/chart.jpg", null, null)
        return conn.textList(m.chat, `*${coinData.symbol} ${coinData.name}*\n\nSilakan pilih rentang waktu untuk grafik:`, false, list, m, { ...contextInfo })
      }

      const range = rangeOptions.includes(args[1].toLowerCase()) ? args[1].toLowerCase() : "all"
      const filteredData = filterTimestampData(coinData.chart, range)
      const cleanedData = filterSameValues(filteredData)

      if (Object.keys(cleanedData).length === 0) return m.reply(`Tidak ada data untuk rentang waktu "${range}".`)

      const chartPoints = Object.values(cleanedData)

      const caption = `
Harga ${capitalize(range)} :
Open   : ${toRupiah(coinData.open)}
Highest: ${toRupiah(coinData.high)}
Lowest : ${toRupiah(coinData.low)}
Close  : ${toRupiah(coinData.harga)}
`.trim()

      const chartImg = await chartImage(chartPoints)
      await conn.sendFile(m.chat, chartImg, null, caption, m)
      break
    }
    default:
      return m.reply("Perintah tidak dikenali!")
  }
}

handler.help = ["crypto"]
handler.tags = ["rpg"]
handler.command = /^((invest(asi)?|crypto)(-buy|-sell|-history|-chart|-candle|-orderbook)?)$/i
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
