// Explicitly enable test mode for test fixtures
process.env.NODE_ENV = "test"
process.env.TEST_WORKER_OVERRIDE = "true"

import test from "node:test"
import assert from "node:assert/strict"
import path from "node:path"
import fs from "node:fs"
import os from "node:os"
import { fileURLToPath } from "node:url"

import { TenantStore } from "../control-plane/tenant-store.js"
import { ProcessManager } from "../control-plane/process-manager.js"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const mockWorkerPath = path.join(__dirname, "fixtures", "mock-worker.js")

test("WhatsApp Connection & Reconnection Logic", async (t) => {
  // Test exponential backoff calculation algorithm
  await t.test("Exponential backoff calculation respects base, multiplier, and max clamp", () => {
    const RECONNECT_BASE_DELAY_MS = 3000
    const RECONNECT_MAX_DELAY_MS = 30000

    function calculateReconnectDelay(attempts) {
      const exponent = Math.max(0, attempts - 1)
      const rawDelay = Math.min(RECONNECT_BASE_DELAY_MS * Math.pow(1.5, exponent), RECONNECT_MAX_DELAY_MS)
      return Math.round(rawDelay)
    }

    // Attempt 1: 3000ms
    assert.equal(calculateReconnectDelay(1), 3000)
    // Attempt 2: 4500ms
    assert.equal(calculateReconnectDelay(2), 4500)
    // Attempt 3: 6750ms
    assert.equal(calculateReconnectDelay(3), 6750)
    // Attempt 4: 10125ms
    assert.equal(calculateReconnectDelay(4), 10125)
    // Attempt 5: 15188ms
    assert.equal(calculateReconnectDelay(5), 15188)
    // Attempt 10: clamped at 30000ms
    assert.equal(calculateReconnectDelay(10), 30000)
    // Attempt 50: clamped at 30000ms
    assert.equal(calculateReconnectDelay(50), 30000)
  })

  // Test disconnection error parsing and categorization
  await t.test("Categorizes disconnect reasons accurately based on statusCode and message", () => {
    function categorizeDisconnect(statusCode, errorMessage = "") {
      const isQrTimeout = errorMessage.includes("QR refs attempts ended") || /qr.*timeout/i.test(errorMessage)
      const isLoggedOut = statusCode === 401
      const isRestartRequired = statusCode === 515
      const isTimedOut = statusCode === 408

      if (isLoggedOut) return { reason: "logged_out", shouldReconnect: false, delay: 0 }
      if (isRestartRequired) return { reason: "restart_required", shouldReconnect: true, delay: 1500 }
      if (isQrTimeout) return { reason: "qr_timeout", shouldReconnect: true, delay: 3000 }
      if (isTimedOut) return { reason: "timed_out", shouldReconnect: true, delay: 3000 }
      return { reason: "connection_closed", shouldReconnect: true, delay: 3000 }
    }

    // Code 401 (logged out)
    const res401 = categorizeDisconnect(401, "Device logged out")
    assert.equal(res401.reason, "logged_out")
    assert.equal(res401.shouldReconnect, false)

    // Code 408 (QR refs ended)
    const resQr408 = categorizeDisconnect(408, "QR refs attempts ended")
    assert.equal(resQr408.reason, "qr_timeout")
    assert.equal(resQr408.shouldReconnect, true)
    assert.equal(resQr408.delay, 3000)

    // Code 408 (Connection was lost / keepalive ping timeout)
    const resLost408 = categorizeDisconnect(408, "Connection was lost")
    assert.equal(resLost408.reason, "timed_out")
    assert.equal(resLost408.shouldReconnect, true)

    // Code 515 (restart required)
    const res515 = categorizeDisconnect(515, "restart required")
    assert.equal(res515.reason, "restart_required")
    assert.equal(res515.shouldReconnect, true)
    assert.equal(res515.delay, 1500)
  })

  // Test mutex & debounce behavior
  await t.test("Reconnect coordinator prevents concurrent reentrant calls", async () => {
    let isReconnecting = false
    let reconnectAttempts = 0
    let scheduledCalls = 0

    function scheduleReconnect() {
      if (isReconnecting) {
        return false // Deduped!
      }
      isReconnecting = true
      reconnectAttempts++
      scheduledCalls++
      return true
    }

    // First call succeeds
    const call1 = scheduleReconnect()
    assert.equal(call1, true)
    assert.equal(reconnectAttempts, 1)
    assert.equal(scheduledCalls, 1)

    // Rapid successive calls while reconnecting must be rejected
    const call2 = scheduleReconnect()
    const call3 = scheduleReconnect()
    const call4 = scheduleReconnect()
    assert.equal(call2, false)
    assert.equal(call3, false)
    assert.equal(call4, false)
    assert.equal(reconnectAttempts, 1)
    assert.equal(scheduledCalls, 1)

    // Reset when connection completes
    isReconnecting = false
    const call5 = scheduleReconnect()
    assert.equal(call5, true)
    assert.equal(reconnectAttempts, 2)
    assert.equal(scheduledCalls, 2)
  })

  // Test ProcessManager handling of 408 IPC message from worker
  await t.test("ProcessManager updates pairing state on 408 timeout IPC without crashing", async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "zyuu-reconnect-test-"))
    const dataDir = path.join(tempDir, "data")
    const tenantsDir = path.join(dataDir, "tenants")
    fs.mkdirSync(dataDir, { recursive: true })
    fs.mkdirSync(tenantsDir, { recursive: true })

    const tenantStore = new TenantStore(dataDir, tenantsDir)

    const tenantId = "tenant_reconnect_408"
    tenantStore.create({ tenantId, name: "Reconnect Test Tenant", plan: "standard" })

    const processManager = new ProcessManager({
      tenantStore,
      projectRoot: path.resolve(__dirname, ".."),
      useMockWorker: true,
      mockScript: mockWorkerPath,
    })

    try {
      await processManager.startWorker(tenantId)
      const desc = processManager.workers.get(tenantId)
      assert.ok(desc && desc.process)

      const waitForStatus = async (expectedStatus, timeoutMs = 2000) => {
        const start = Date.now()
        while (Date.now() - start < timeoutMs) {
          const st = processManager.getPairingState(tenantId)
          if (st.status === expectedStatus) return st
          await new Promise((r) => setTimeout(r, 25))
        }
        return processManager.getPairingState(tenantId)
      }

      // Simulate QR generation
      desc.process.send({ type: "simulate_qr", qr: "2@sampleQrForReconnectTest" })
      const qrState = await waitForStatus("qr_ready")
      assert.equal(qrState.status, "qr_ready")

      // Simulate Baileys 408 QR timeout
      desc.process.send({
        type: "simulate_408_timeout",
        reason: "qr_timeout",
        message: "QR refs attempts ended",
      })
      const timeoutState = await waitForStatus("disconnected")
      assert.equal(timeoutState.status, "disconnected")
      assert.equal(timeoutState.qr, null)

      // Verify worker process is still alive and running (did NOT crash or exit)
      const workerStatus = processManager.getWorkerStatus(tenantId)
      assert.equal(workerStatus.state, "RUNNING")
      assert.ok(workerStatus.pid > 0)

      // Simulate new QR arrival after reconnection
      desc.process.send({ type: "simulate_qr", qr: "2@refreshedQrAfterReconnect" })
      const refreshedState = await waitForStatus("qr_ready")
      assert.equal(refreshedState.status, "qr_ready")
      assert.equal(refreshedState.qr, "2@refreshedQrAfterReconnect")
    } finally {
      try {
        await processManager.stopWorker(tenantId)
      } catch {}
      fs.rmSync(tempDir, { recursive: true, force: true })
    }
  })

  // Test single worker invariant per tenant
  await t.test("ProcessManager enforces strict single worker invariant per tenant", async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "zyuu-single-worker-test-"))
    const dataDir = path.join(tempDir, "data")
    const tenantsDir = path.join(dataDir, "tenants")
    fs.mkdirSync(dataDir, { recursive: true })
    fs.mkdirSync(tenantsDir, { recursive: true })

    const tenantStore = new TenantStore(dataDir, tenantsDir)
    const tenantId = "tenant_single_worker"
    tenantStore.create({ tenantId, name: "Single Worker Tenant", plan: "standard" })

    const processManager = new ProcessManager({
      tenantStore,
      projectRoot: path.resolve(__dirname, ".."),
      useMockWorker: true,
      mockScript: mockWorkerPath,
    })

    try {
      await processManager.startWorker(tenantId)
      assert.equal(processManager.workers.get(tenantId)?.state, "RUNNING")

      // Attempting to start a second worker for the same tenant must throw WorkerAlreadyRunningError
      await assert.rejects(
        async () => {
          await processManager.startWorker(tenantId)
        },
        {
          name: "WorkerAlreadyRunningError",
          statusCode: 409,
        }
      )

      // Verify still exactly 1 process exists
      assert.equal(processManager.workers.size, 1)
      assert.ok(processManager.workers.get(tenantId)?.pid > 0)
    } finally {
      try {
        await processManager.stopWorker(tenantId)
      } catch {}
      fs.rmSync(tempDir, { recursive: true, force: true })
    }
  })

  // Test socket teardown and timer cancellation on shutdown
  await t.test("Socket teardown and timer cleanup cleanly ends resources on exit", () => {
    let timerCleared = false
    let connEnded = false
    let listenersRemoved = false

    let reconnectTimer = setTimeout(() => {}, 10000)
    const mockConn = {
      ev: {
        removeAllListeners: () => {
          listenersRemoved = true
        },
      },
      end: (err) => {
        connEnded = true
      },
    }

    function cleanup(timer, conn) {
      if (timer) {
        clearTimeout(timer)
        timerCleared = true
      }
      if (conn) {
        conn.ev?.removeAllListeners()
        conn.end?.(new Error("Cleanup"))
      }
    }

    cleanup(reconnectTimer, mockConn)
    assert.equal(timerCleared, true)
    assert.equal(connEnded, true)
    assert.equal(listenersRemoved, true)
  })
})
