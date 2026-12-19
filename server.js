import express from "express"
import crypto from "crypto"
import chalk from "chalk"

if (!global.features || !global.features.midtrans) {
  console.warn("Midtrans Callback API Dinonaktifkan")
} else {
  const app = express()
  const port = process.env.PORT || 3000
  const serverKey = process.env.MIDTRANS_SERVER_KEY || ""

  app.use(express.json())

  app.post("/midtrans/callback", (req, res) => {
    const body = req.body

    if (!body || !body.order_id || !body.status_code || !body.gross_amount || !body.signature_key) {
      return res.status(400).json({ error: "Missing required fields" })
    }

    const signature = generateMidtransSignature(body.order_id, body.status_code, body.gross_amount, serverKey)

    if (signature !== body.signature_key) {
      return res.status(400).json({ error: "Invalid signature" })
    }

    const bot = global.db.data.bots
    const targetKey = Object.keys(bot.transaksi || {}).find((v) => v === body.order_id)

    if (!targetKey) {
      return res.status(200).json({ success: true })
    }

    const currentTrx = bot.transaksi[targetKey]
    if (currentTrx.harga && Math.round(Number(body.gross_amount)) !== Math.round(Number(currentTrx.harga))) {
      return res.status(400).json({ error: "Gross amount mismatch" })
    }

    if (body.fraud_status && body.fraud_status !== "accept") {
      bot.transaksi[targetKey].status = "fraud"
      return res.status(200).json({ success: true })
    }

    bot.transaksi[targetKey].status = body.transaction_status
    bot.transaksi[targetKey].lastUpdate = Date.now()
    return res.status(200).json({ success: true })
  })

  const server = app.listen(port, () => {
    if (typeof console.success === 'function') {
      console.success(`Callback API aktif di: http://localhost:${port}\n`)
    } else {
      console.log(`Callback API aktif di: http://localhost:${port}\n`)
    }
  })

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.warn(`[Server] Port ${port} is already in use. Web callback server disabled for this worker instance.`)
    } else {
      console.error(`[Server] Web server error: ${err.message}`)
    }
  })

  app.get("/ping", (req, res) => res.send("pong"))

  function generateMidtransSignature(order_id, status_code, gross_amount, server_key) {
    const input = order_id + status_code + gross_amount + server_key
    return crypto.createHash("sha512").update(input).digest("hex")
  }
}
