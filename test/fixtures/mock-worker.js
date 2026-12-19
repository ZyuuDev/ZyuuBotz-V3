// Dedicated harmless mock worker fixture for test suites
// Emulates child process lifecycle without external network calls or WhatsApp connections.

const tenantId = process.env.TENANT_ID || "mock-tenant"
const shouldCrash = process.argv.includes("--crash") || process.env.CRASH_ON_START === "true"

console.log(`[MockWorker] Started worker process for tenant: ${tenantId}`)
console.error(`[MockWorker] Standard error stream initialized.`)

if (shouldCrash) {
  console.log(`[MockWorker] Simulating immediate failure crash.`)
  process.exit(1)
}

// IPC message handler for automated test suites
if (process.send) {
  process.on("message", (msg) => {
    if (!msg || typeof msg !== "object") return

    if (msg.type === "request_pairing_code" && msg.phoneNumber) {
      process.send({
        version: "1.0",
        tenantId,
        type: "pairing_code",
        payload: { code: "1234-5678", phoneNumber: msg.phoneNumber },
        timestamp: Date.now(),
      })
    } else if (msg.type === "simulate_error") {
      process.send({
        version: "1.0",
        tenantId,
        type: "error",
        payload: {
          code: msg.code || "CONNECTION_CLOSED",
          message: msg.message || "Koneksi WhatsApp terputus sebelum kode pairing berhasil dibuat.",
        },
        timestamp: Date.now(),
      })
    } else if (msg.type === "simulate_qr") {
      process.send({
        version: "1.0",
        tenantId,
        type: "qr",
        payload: { qr: msg.qr || "2@mockBaileysQrCodeStringSample" },
        timestamp: Date.now(),
      })
    } else if (msg.type === "simulate_connected") {
      process.send({
        version: "1.0",
        tenantId,
        type: "status",
        payload: { connection: "open", isOnline: true },
        timestamp: Date.now(),
      })
    } else if (msg.type === "simulate_disconnected") {
      process.send({
        version: "1.0",
        tenantId,
        type: "status",
        payload: { connection: "close", isOnline: false, statusCode: 503, reason: "connection_closed" },
        timestamp: Date.now(),
      })
    } else if (msg.type === "simulate_logged_out") {
      process.send({
        version: "1.0",
        tenantId,
        type: "status",
        payload: { connection: "close", isOnline: false, statusCode: 401, reason: "logged_out" },
        timestamp: Date.now(),
      })
    } else if (msg.type === "simulate_408_timeout") {
      process.send({
        version: "1.0",
        tenantId,
        type: "status",
        payload: {
          connection: "close",
          isOnline: false,
          statusCode: 408,
          reason: msg.reason || "qr_timeout",
          message: msg.message || "QR refs attempts ended",
        },
        timestamp: Date.now(),
      })
    } else if (msg.type === "simulate_cross_tenant") {
      process.send({
        version: "1.0",
        tenantId: "unauthorized_tenant_spoofed",
        type: "qr",
        payload: { qr: "2@spoofedQrData" },
        timestamp: Date.now(),
      })
    } else if (msg.type === "simulate_oversized") {
      process.send({
        version: "1.0",
        tenantId,
        type: "qr",
        payload: { qr: "x".repeat(5000) },
        timestamp: Date.now(),
      })
    }
  })
}

// Keep event loop alive
const timer = setInterval(() => {
  // heartbeat
}, 1000)

process.on("SIGTERM", () => {
  console.log(`[MockWorker] Received SIGTERM. Cleaning up gracefully.`)
  clearInterval(timer)
  process.exit(0)
})

process.on("SIGINT", () => {
  clearInterval(timer)
  process.exit(0)
})
