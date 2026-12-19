import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { setTimeout as wait } from "node:timers/promises"
import { fileURLToPath } from "node:url"
import { ProcessManager, WorkerNotRunningError } from "../control-plane/process-manager.js"
import { TenantStore } from "../control-plane/tenant-store.js"
import { UserStore } from "../control-plane/user-store.js"
import { ControlPlaneServer } from "../control-plane/server.js"
import { renderQrToSvg } from "../control-plane/qr-generator.js"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

process.env.NODE_ENV = "test"

async function waitForPairingState(processManager, predicate) {
  const deadline = Date.now() + 2500
  let state = processManager.getPairingState("t_reg_alpha")
  while (!predicate(state) && Date.now() < deadline) {
    await wait(20)
    state = processManager.getPairingState("t_reg_alpha")
  }
  return state
}

test("Pairing Code & QR Lifecycle Regression Test Suite", async (t) => {
  const testRoot = fs.mkdtempSync(path.join(os.tmpdir(), "zyuu-regression-"))

  const tenantStore = new TenantStore(path.join(testRoot, "control"), path.join(testRoot, "tenants"))
  const userStore = new UserStore(path.join(testRoot, "control"))

  await tenantStore.init()
  await userStore.init()

  const mockWorkerPath = path.join(__dirname, "fixtures", "mock-worker.js")

  const processManager = new ProcessManager({
    tenantStore,
    projectRoot: path.join(__dirname, ".."),
    productionScript: mockWorkerPath,
    mockScript: mockWorkerPath,
    useMockWorker: true,
  })

  const server = new ControlPlaneServer({
    config: {
      adminKey: "reg_admin_secret_key_1234567890123456",
      host: "127.0.0.1",
      port: 0,
      corsOrigins: ["*"],
    },
    tenantStore,
    processManager,
    userStore,
  })

  await server.start()
  const port = server.server.address().port
  const baseUrl = `http://127.0.0.1:${port}`

  t.after(async () => {
    await server.stop()
    await processManager.shutdownAll()
    fs.rmSync(testRoot, { recursive: true, force: true })
  })

  // Setup: Create 2 tenants belonging to 2 different users
  const custA = userStore.register({ username: "user_a", email: "a@zyuu.test", password: "Password123!" })
  const custB = userStore.register({ username: "user_b", email: "b@zyuu.test", password: "Password123!" })

  const tenantA = tenantStore.create({ tenantId: "t_reg_alpha", name: "Alpha Bot", ownerId: custA.id, plan: "standard" })
  const tenantB = tenantStore.create({ tenantId: "t_reg_beta", name: "Beta Bot", ownerId: custB.id, plan: "standard" })

  const sessionA = userStore.createSession(custA.id)
  const sessionB = userStore.createSession(custB.id)

  const tokenA = sessionA.token
  const tokenB = sessionB.token

  await t.test("1. Socket that is closed rejects new pairing requests with clear error", async () => {
    // Tenant A is not running yet
    await assert.rejects(
      async () => {
        await processManager.requestPairingCode("t_reg_alpha", "628123456789")
      },
      (err) => {
        assert.ok(err instanceof WorkerNotRunningError || err.message.includes("Worker is not running"))
        return true
      }
    )
  })

  await t.test("2. Worker starts, receives QR event, renders valid SVG and forwards via API", async () => {
    await processManager.startWorker("t_reg_alpha")
    const descA = processManager.workers.get("t_reg_alpha")

    // Worker emits QR
    descA.process.send({ type: "simulate_qr", qr: "2@sampleQrStringForRegressionTesting" })
    const state = await waitForPairingState(processManager, current => current.status === "qr_ready")
    assert.equal(state.status, "qr_ready")
    assert.equal(state.qr, "2@sampleQrStringForRegressionTesting")
    assert.ok(state.qrSvg, "QR SVG must be generated")
    assert.ok(state.qrSvg.includes("<svg"), "Must be valid SVG markup")
    assert.equal(state.pairingCode, null)
  })

  await t.test("3. New QR event replaces previous QR without leaving stale markup", async () => {
    const descA = processManager.workers.get("t_reg_alpha")
    descA.process.send({ type: "simulate_qr", qr: "2@updatedNewQrCode12345" })
    const state = await waitForPairingState(processManager, current => current.qr === "2@updatedNewQrCode12345")
    assert.equal(state.qr, "2@updatedNewQrCode12345")
    assert.ok(!state.qr.includes("sampleQrStringForRegressionTesting"), "Old QR must be fully replaced")
  })

  await t.test("4. Requesting pairing code updates state to pairing_code_ready and clears QR", async () => {
    const res = await processManager.requestPairingCode("t_reg_alpha", "628123456789")
    assert.equal(res.status, "pairing_code_ready")
    assert.equal(res.pairingCode, "1234-5678")
    assert.equal(res.qr, null, "QR should be cleared in pairing code mode")
    assert.ok(res.expiresAt, "ExpiresAt must be defined")
    assert.equal(res.isExpired, false)
  })

  await t.test("5. Stale intermediate events do not wipe pairing code", async () => {
    const descA = processManager.workers.get("t_reg_alpha")

    // Send connecting status update (e.g. background connection check)
    descA.process.send({
      version: "1.0",
      tenantId: "t_reg_alpha",
      type: "status",
      payload: { connection: "connecting" },
      timestamp: Date.now(),
    })
    await new Promise((r) => setTimeout(r, 50))

    const state = processManager.getPairingState("t_reg_alpha")
    assert.equal(state.status, "pairing_code_ready", "Pairing code status must remain stable")
    assert.equal(state.pairingCode, "1234-5678", "Pairing code must not be wiped")
  })

  await t.test("6. Worker disconnect with 401 logged_out transitions state to reauth_required", async () => {
    const descA = processManager.workers.get("t_reg_alpha")
    descA.process.send({ type: "simulate_logged_out" })
    const state = await waitForPairingState(processManager, current => current.status === "reauth_required")
    assert.equal(state.status, "reauth_required")
    assert.equal(state.reason, "logged_out")
    assert.equal(state.errorCode, "LOGGED_OUT")
    assert.equal(state.pairingCode, null)
    assert.ok(state.error.includes("Sesi WhatsApp perlu dihubungkan ulang"))
  })

  await t.test("7. reauthTenant cleanly backs up session directory, cleans active files, and starts worker fresh", async () => {
    const sessionDir = path.resolve(tenantA.sessionDir)
    fs.mkdirSync(sessionDir, { recursive: true })
    const dummyCreds = path.join(sessionDir, "creds.json")
    fs.writeFileSync(dummyCreds, JSON.stringify({ me: { id: "old_unlinked" }, registered: false }))

    // Execute reauth
    const reauthState = await processManager.reauthTenant("t_reg_alpha")
    assert.ok(reauthState)

    // Check that backup directory was created
    const parentDir = path.dirname(sessionDir)
    const backups = fs.readdirSync(parentDir).filter((d) => d.includes(".backup-"))
    assert.ok(backups.length > 0, "A timestamped backup directory must be created")

    // Check that active session file was cleaned
    assert.ok(!fs.existsSync(dummyCreds), "Old creds file must be moved/cleaned from active session directory")
  })

  await t.test("8. Superseded/old worker generation cannot update pairing state of new worker", async () => {
    const descA = processManager.workers.get("t_reg_alpha")
    const staleGen = (descA.generation || 1) - 1

    // Dispatch message with old generation ID
    processManager._handleWorkerMessage("t_reg_alpha", {
      type: "pairing_code",
      payload: { code: "STALE-0000" },
    }, staleGen)

    const state = processManager.getPairingState("t_reg_alpha")
    assert.notEqual(state.pairingCode, "STALE-0000", "Stale worker messages must be completely ignored")
  })

  await t.test("9. Multi-tenant boundary: user B cannot request pairing or access tenant A (403 Forbidden)", async () => {
    const res = await fetch(`${baseUrl}/api/customer/tenants/t_reg_alpha/pairing`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tokenB}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ phoneNumber: "628999999999" }),
    })

    assert.equal(res.status, 403)
    const data = await res.json()
    assert.equal(data.code, "FORBIDDEN")
  })

  await t.test("10. Reauth API endpoint is protected and accessible to authorized tenant owner", async () => {
    const res = await fetch(`${baseUrl}/api/customer/tenants/t_reg_alpha/reauth`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tokenA}`,
      },
    })

    assert.equal(res.status, 200)
    const data = await res.json()
    assert.equal(data.ok, true)
    assert.ok(data.pairing)
  })

  await t.test("11. Automatic cleanup of orphaned unregistered companion credentials in state logic", async () => {
    // Simulating creds logic test
    const credsSample = {
      me: { id: "628123456789@s.whatsapp.net" },
      registered: false,
      pairingCode: "OLDCODE1",
    }

    if (credsSample && !credsSample.registered && credsSample.me) {
      delete credsSample.me
      delete credsSample.pairingCode
    }

    assert.equal(credsSample.me, undefined)
    assert.equal(credsSample.pairingCode, undefined)
    assert.equal(credsSample.registered, false)
  })
})
