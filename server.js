import express from 'express'
import crypto from 'crypto'

const app = express()
const port = process.env.PORT || 3000
const serverKey = process.env.MIDTRANS_SERVER_KEY || ""

conn.pembayaran = conn.pembayaran || {}

app.use(express.json())

app.post('/midtrans/callback', (req, res) => {
  const body = req.body

  console.log(body)

  if (!body || !body.order_id || !body.status_code || !body.gross_amount || !body.signature_key) {
    return res.status(400).json({ error: 'Missing required fields' })
  }

  const signature = generateMidtransSignature(
    body.order_id,
    body.status_code,
    body.gross_amount,
    serverKey
  )

  console.log(signature)
  if (signature !== body.signature_key) {
    return res.status(400).json({ error: 'Invalid signature' })
  }

  const key = Object.keys(conn.pembayaran).find(
    k => conn.pembayaran[k].refID === body.order_id
  )

  if (!key) {
    return res.status(200).json({ success: true })
  }

  if (body.transaction_status === 'pending') {
    console.log('Transaksi ' + body.transaction_status)
    return res.status(200).json({ success: true })
  }

  if (body.transaction_status === 'cancel') {
    console.log('Transaksi ' + body.transaction_status)
    clearTimeout(conn.pembayaran[key].expired)
    delete conn.pembayaran[key]
    return res.status(200).json({ success: true })
  }

  console.log('Transaksi ' + body.transaction_status)
  conn.pembayaran[key].status = body.transaction_status

  res.status(200).json({ success: true })
})

app.listen(port, () => {
  console.log(`Callback API aktif di http://localhost:${port}`)
})

function generateMidtransSignature(order_id, status_code, gross_amount, server_key) {
  const input = order_id + status_code + gross_amount + server_key
  return crypto.createHash('sha512').update(input).digest('hex')
}
