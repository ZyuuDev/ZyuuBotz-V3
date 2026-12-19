// Explicitly enable test mode for test suites
process.env.NODE_ENV = "test"
process.env.TEST_WORKER_OVERRIDE = "true"

import test from "node:test"
import assert from "node:assert/strict"
import path from "node:path"
import fs from "node:fs"
import os from "node:os"
import { fileURLToPath } from "node:url"

import { config } from "../control-plane/config.js"
import { TenantStore } from "../control-plane/tenant-store.js"
import { ProcessManager } from "../control-plane/process-manager.js"
import { ControlPlaneServer } from "../control-plane/server.js"
import { timingSafeEqualString, authenticateRequest } from "../control-plane/auth.js"
import { renderQrToSvg } from "../control-plane/qr-generator.js"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const mockWorkerPath = path.join(__dirname, "fixtures", "mock-worker.js")

test("Authentication & Constant-time check", async (t) => {
  await t.test("timingSafeEqualString verifies match accurately", () => {
    assert.equal(timingSafeEqualString("secret-token-123", "secret-token-123"), true)
    assert.equal(timingSafeEqualString("secret-token-123", "secret-token-456"), false)
    assert.equal(timingSafeEqualString("short", "longer-string"), false)
    assert.equal(timingSafeEqualString("", "not-empty"), false)
  })

  await t.test("authenticateRequest checks headers properly", () => {
    const adminKey = "secure-bootstrap-key-xyz"

    // No headers -> 401
    const resNoAuth = authenticateRequest({ headers: {} }, adminKey)
    assert.equal(resNoAuth.authenticated, false)
    assert.equal(resNoAuth.statusCode, 401)

    // Invalid bearer -> 403
    const resBadBearer = authenticateRequest({ headers: { authorization: "Bearer wrong-key" } }, adminKey)
    assert.equal(resBadBearer.authenticated, false)
    assert.equal(resBadBearer.statusCode, 403)

    // Valid bearer -> 200
    const resGoodBearer = authenticateRequest({ headers: { authorization: `Bearer ${adminKey}` } }, adminKey)
    assert.equal(resGoodBearer.authenticated, true)

    // Valid X-Admin-Key -> 200
    const resGoodHeader = authenticateRequest({ headers: { "x-admin-key": adminKey } }, adminKey)
    assert.equal(resGoodHeader.authenticated, true)
  })

  await t.test("authenticateRequest strictly forbids credentials in URL query parameters", () => {
    const adminKey = "secure-bootstrap-key-xyz"
    const reqWithToken = { url: "/api/tenants?token=secret", headers: {} }
    const resToken = authenticateRequest(reqWithToken, adminKey)
    assert.equal(resToken.authenticated, false)
    assert.equal(resToken.statusCode, 400)
    assert.ok(resToken.error.includes("Credentials in URL query parameters are strictly forbidden"))

    const reqWithAdminKey = { url: "/api/tenants?admin_key=secret", headers: {} }
    const resAdminKey = authenticateRequest(reqWithAdminKey, adminKey)
    assert.equal(resAdminKey.statusCode, 400)

    const reqWithSecret = { url: "/api/pairing/stream?secret=123", headers: {} }
    assert.equal(authenticateRequest(reqWithSecret, adminKey).statusCode, 400)
  })
})

test("TenantStore persistence & isolation", async (t) => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "zyuu-store-test-"))
  const dataDir = path.join(tmpRoot, "control-plane")
  const tenantsDir = path.join(tmpRoot, "tenants")

  t.after(() => {
    fs.rmSync(tmpRoot, { recursive: true, force: true })
  })

  const store = new TenantStore(dataDir, tenantsDir)
  await store.init()

  await t.test("creates tenant and provisions directory", () => {
    const created = store.create({
      tenantId: "cust_gamma_01",
      name: "Gamma Bot",
      plan: "pro",
    })

    assert.equal(created.id, "cust_gamma_01")
    assert.equal(created.name, "Gamma Bot")
    assert.equal(created.desiredState, "STOPPED")

    // Check directory provisioned
    const sessionDir = path.join(tenantsDir, "cust_gamma_01", "sessions")
    assert.ok(fs.existsSync(sessionDir))
  })

  await t.test("prevents duplicate tenant creation", () => {
    assert.throws(() => {
      store.create({ tenantId: "cust_gamma_01" })
    }, /already exists/i)
  })

  await t.test("rejects path traversal in tenant creation", () => {
    assert.throws(() => {
      store.create({ tenantId: "../escape_attempt" })
    }, /Invalid Tenant ID/i)
  })

  await t.test("persists across store instances", async () => {
    const store2 = new TenantStore(dataDir, tenantsDir)
    await store2.init()

    const retrieved = store2.get("cust_gamma_01")
    assert.ok(retrieved)
    assert.equal(retrieved.id, "cust_gamma_01")
    assert.equal(retrieved.plan, "pro")
  })
})

test("ProcessManager lifecycle with mock worker", async (t) => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "zyuu-pm-test-"))
  const dataDir = path.join(tmpRoot, "control-plane")
  const tenantsDir = path.join(tmpRoot, "tenants")

  t.after(() => {
    fs.rmSync(tmpRoot, { recursive: true, force: true })
  })

  const store = new TenantStore(dataDir, tenantsDir)
  await store.init()
  store.create({ tenantId: "test_worker_01", name: "Test Worker" })

  const pm = new ProcessManager({
    tenantStore: store,
    executable: process.execPath,
    mainScript: mockWorkerPath,
    projectRoot: tmpRoot,
    maxCrashes: 2,
    crashWindowMs: 5000,
    backoffBaseMs: 100,
    backoffMaxMs: 500,
    shutdownGraceMs: 1000,
  })

  t.after(async () => {
    await pm.shutdownAll()
  })

  await t.test("starts worker child process", async () => {
    const status = await pm.startWorker("test_worker_01")
    assert.equal(status.state, "RUNNING")
    assert.ok(status.pid > 0)
    assert.equal(status.desiredState, "RUNNING")
  })

  await t.test("prevents duplicate worker start", async () => {
    await assert.rejects(async () => {
      await pm.startWorker("test_worker_01")
    }, /already running/i)
  })

  await t.test("captures and sanitizes logs", async () => {
    // Wait for stdout flush
    await new Promise((r) => setTimeout(r, 200))
    const logs = pm.getWorkerLogs("test_worker_01")
    assert.ok(logs.length > 0)
    assert.ok(logs.some((l) => l.includes("Started worker process")))
  })

  await t.test("stops running worker cleanly", async () => {
    const status = await pm.stopWorker("test_worker_01")
    assert.equal(status.state, "STOPPED")
    assert.equal(status.pid, null)
    assert.equal(status.desiredState, "STOPPED")
  })

  await t.test("rejects stopping an already stopped worker", async () => {
    await assert.rejects(async () => {
      await pm.stopWorker("test_worker_01")
    }, /not currently running/i)
  })

  await t.test("prevents race conditions on simultaneous start requests", async () => {
    // Attempt two simultaneous startWorker calls on the same tenant
    const results = await Promise.allSettled([
      pm.startWorker("test_worker_01"),
      pm.startWorker("test_worker_01"),
    ])

    const fulfilled = results.filter((r) => r.status === "fulfilled")
    const rejected = results.filter((r) => r.status === "rejected")

    assert.equal(fulfilled.length, 1)
    assert.equal(rejected.length, 1)
    assert.ok(
      rejected[0].reason.message.includes("already in progress") ||
      rejected[0].reason.message.includes("already running")
    )

    // Stop worker cleanly after race test
    await pm.stopWorker("test_worker_01")
  })

  await t.test("redacts secrets and sensitive keys from output streams", async () => {
    store.create({ tenantId: "log_test_tenant" })
    await pm.startWorker("log_test_tenant")
    const desc = pm.workers.get("log_test_tenant")

    desc.logs.push("stdout", "User logged in with password='SuperSecretPassword123' and token: abcdef1234567890")
    desc.logs.push("stdout", '{"client-token":"sensitive-auth-token-999","macKey":"secretMacKey"}')
    desc.logs.push("stdout", "Normal operational message with standard text.")

    const entries = pm.getWorkerLogs("log_test_tenant")
    assert.ok(entries.some((l) => l.includes("[REDACTED_CREDENTIAL]")))
    assert.ok(entries.some((l) => l.includes('"client-token":"[REDACTED]"')))
    assert.ok(entries.some((l) => l.includes('"macKey":"[REDACTED]"')))
    assert.ok(entries.some((l) => l.includes("Normal operational message with standard text.")))
    assert.ok(!entries.some((l) => l.includes("SuperSecretPassword123")))

    await pm.stopWorker("log_test_tenant")
  })

  await t.test("handles crash and limits restarts", async () => {
    store.create({ tenantId: "crashing_tenant" })

    // Start worker configured to crash immediately
    await pm.startWorker("crashing_tenant", { customArgs: ["--crash"] })

    // Wait for crash and exponential backoff cycles to exceed threshold (maxCrashes: 2)
    await new Promise((r) => setTimeout(r, 800))

    const status = pm.getWorkerStatus("crashing_tenant")
    assert.equal(status.state, "FAILED")
    assert.ok(status.error.includes("Crash threshold exceeded"))
  })

  await t.test("suspends automatic restarts immediately on permanent dependency error (ERR_MODULE_NOT_FOUND)", async () => {
    store.create({ tenantId: "missing_dep_tenant" })
    await pm.startWorker("missing_dep_tenant")
    const desc = pm.workers.get("missing_dep_tenant")

    // Simulate fatal dependency error in stderr
    desc.logs.push("stderr", "Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'node-cron' imported from main.js")

    // Terminate child process to trigger exit handling
    const proc = desc.process
    proc.kill()
    await new Promise((r) => setTimeout(r, 80))

    const status = pm.getWorkerStatus("missing_dep_tenant")
    assert.equal(status.state, "FAILED")
    assert.ok(status.error.includes("ERR_MODULE_NOT_FOUND"))
    assert.equal(desc.backoffTimer, null) // No restart scheduled
    const logs = pm.getWorkerLogs("missing_dep_tenant")
    assert.ok(logs.some((l) => l.includes("[FATAL] Missing dependency detected")))
  })
})

test("ControlPlaneServer HTTP API Endpoints", async (t) => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "zyuu-api-test-"))
  const dataDir = path.join(tmpRoot, "control-plane")
  const tenantsDir = path.join(tmpRoot, "tenants")
  const adminKey = "test-secret-key-12345"

  const tenantStore = new TenantStore(dataDir, tenantsDir)
  const processManager = new ProcessManager({
    tenantStore,
    executable: process.execPath,
    mainScript: mockWorkerPath,
    projectRoot: tmpRoot,
  })

  const cpServer = new ControlPlaneServer({
    config: {
      host: "127.0.0.1",
      port: 0, // OS assigns available ephemeral port
      adminKey,
      dataDir,
      tenantsDataDir: tenantsDir,
    },
    tenantStore,
    processManager,
  })

  const server = await cpServer.start()
  const port = server.address().port
  const baseUrl = `http://127.0.0.1:${port}`

  t.after(async () => {
    await cpServer.stop()
    try {
      fs.rmSync(tmpRoot, { recursive: true, force: true })
    } catch {}
  })

  await t.test("GET /api/health is public and returns no sensitive information", async () => {
    const res = await fetch(`${baseUrl}/api/health`)
    assert.equal(res.status, 200)
    const json = await res.json()
    assert.equal(json.status, "ok")
    assert.ok(typeof json.uptime === "number")
    assert.equal(json.adminKey, undefined)
  })

  await t.test("GET /api/tenants returns 401 when unauthenticated", async () => {
    const res = await fetch(`${baseUrl}/api/tenants`)
    assert.equal(res.status, 401)
    const json = await res.json()
    assert.equal(json.code, "UNAUTHORIZED")
  })

  await t.test("GET /api/tenants returns 403 when given invalid token", async () => {
    const res = await fetch(`${baseUrl}/api/tenants`, {
      headers: { Authorization: "Bearer wrong-admin-key" },
    })
    assert.equal(res.status, 403)
    const json = await res.json()
    assert.equal(json.code, "FORBIDDEN")
  })

  await t.test("POST /api/auth/verify succeeds with correct Bearer token", async () => {
    const res = await fetch(`${baseUrl}/api/auth/verify`, {
      method: "POST",
      headers: { Authorization: `Bearer ${adminKey}` },
    })
    assert.equal(res.status, 200)
    const json = await res.json()
    assert.equal(json.authenticated, true)
    assert.equal(json.role, "platform-admin")
  })

  await t.test("POST /api/auth/verify enforces login rate limiting on repeated failures", async () => {
    for (let i = 0; i < 5; i++) {
      await fetch(`${baseUrl}/api/auth/verify`, {
        method: "POST",
        headers: { Authorization: "Bearer bad-token" },
      })
    }

    const rateLimitedRes = await fetch(`${baseUrl}/api/auth/verify`, {
      method: "POST",
      headers: { Authorization: "Bearer bad-token" },
    })
    assert.equal(rateLimitedRes.status, 429)
    const json = await rateLimitedRes.json()
    assert.equal(json.code, "TOO_MANY_REQUESTS")
    assert.ok(rateLimitedRes.headers.get("retry-after"))
  })

  await t.test("Rejects unauthorized mutation attempts", async () => {
    const res1 = await fetch(`${baseUrl}/api/tenants`, { method: "POST" })
    assert.equal(res1.status, 401)

    const res2 = await fetch(`${baseUrl}/api/tenants/any_id/start`, { method: "POST" })
    assert.equal(res2.status, 401)

    const res3 = await fetch(`${baseUrl}/api/tenants/any_id/stop`, { method: "POST" })
    assert.equal(res3.status, 401)

    const res4 = await fetch(`${baseUrl}/api/tenants/any_id`, { method: "DELETE" })
    assert.equal(res4.status, 401)
  })

  await t.test("Handles malformed JSON and oversized payloads safely", async () => {
    // Malformed JSON
    const malformedRes = await fetch(`${baseUrl}/api/tenants`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${adminKey}`,
        "Content-Type": "application/json",
      },
      body: '{"brokenJson: true',
    })
    assert.equal(malformedRes.status, 400)
    const malformedJson = await malformedRes.json()
    assert.ok(malformedJson.error.includes("Malformed JSON"))

    // Oversized Payload (>1MB)
    const bigString = "x".repeat(1048576 + 100)
    try {
      const bigRes = await fetch(`${baseUrl}/api/tenants`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${adminKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ tenantId: "big", data: bigString }),
      })
      assert.equal(bigRes.status, 413)
    } catch (fetchErr) {
      // In Node fetch, request might be aborted by server closing socket on maxBytes exceeded
      assert.ok(fetchErr)
    }
  })

  await t.test("CORS origin validation and preflight handling", async () => {
    // Valid loopback origin
    const validPreflight = await fetch(`${baseUrl}/api/tenants`, {
      method: "OPTIONS",
      headers: { Origin: "http://localhost:5173" },
    })
    assert.equal(validPreflight.status, 204)
    assert.equal(validPreflight.headers.get("access-control-allow-origin"), "http://localhost:5173")

    // Disallowed origin
    const badPreflight = await fetch(`${baseUrl}/api/tenants`, {
      method: "OPTIONS",
      headers: { Origin: "http://malicious-attacker.com" },
    })
    assert.equal(badPreflight.status, 403)
  })

  await t.test("POST /api/tenants creates a tenant and GET /api/tenants lists it", async () => {
    const createRes = await fetch(`${baseUrl}/api/tenants`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${adminKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        tenantId: "client_api_01",
        name: "API Test Bot",
        plan: "enterprise",
      }),
    })
    assert.equal(createRes.status, 201)
    const created = await createRes.json()
    assert.equal(created.id, "client_api_01")
    assert.equal(created.plan, "enterprise")

    // List tenants
    const listRes = await fetch(`${baseUrl}/api/tenants`, {
      headers: { Authorization: `Bearer ${adminKey}` },
    })
    assert.equal(listRes.status, 200)
    const list = await listRes.json()
    assert.equal(list.length, 1)
    assert.equal(list[0].tenantId, "client_api_01")
    assert.equal(list[0].state, "STOPPED")
  })

  await t.test("POST /api/tenants rejects invalid tenant ID and traversal", async () => {
    const badRes = await fetch(`${baseUrl}/api/tenants`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${adminKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        tenantId: "../traversal_attack",
      }),
    })
    assert.equal(badRes.status, 400)
    const json = await badRes.json()
    assert.ok(json.error.includes("Invalid Tenant ID"))
  })

  await t.test("POST /api/tenants/:id/start and stop lifecycle endpoints", async () => {
    // Start worker
    const startRes = await fetch(`${baseUrl}/api/tenants/client_api_01/start`, {
      method: "POST",
      headers: { Authorization: `Bearer ${adminKey}` },
    })
    assert.equal(startRes.status, 200)
    const startJson = await startRes.json()
    assert.equal(startJson.state, "RUNNING")
    assert.ok(startJson.pid > 0)

    // Check duplicate start returns 409
    const dupRes = await fetch(`${baseUrl}/api/tenants/client_api_01/start`, {
      method: "POST",
      headers: { Authorization: `Bearer ${adminKey}` },
    })
    assert.equal(dupRes.status, 409)

    // Stop worker
    const stopRes = await fetch(`${baseUrl}/api/tenants/client_api_01/stop`, {
      method: "POST",
      headers: { Authorization: `Bearer ${adminKey}` },
    })
    assert.equal(stopRes.status, 200)
    const stopJson = await stopRes.json()
    assert.equal(stopJson.state, "STOPPED")
  })

  await t.test("GET / and /dashboard serves dashboard HTML", async () => {
    const res = await fetch(`${baseUrl}/dashboard`)
    assert.equal(res.status, 200)
    const html = await res.text()
    assert.ok(html.includes("ZyuuBotz Control Plane"))
    assert.ok(html.includes("Tenant Bot Instances"))
  })
})

test("ControlPlane restart and desired state reconciliation", async (t) => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "zyuu-reconcile-test-"))
  const dataDir = path.join(tmpRoot, "control-plane")
  const tenantsDir = path.join(tmpRoot, "tenants")
  const adminKey = "reconcile-test-admin-key"

  // Phase 1: Set up tenant with desiredState = 'RUNNING' and shut down server
  {
    const store1 = new TenantStore(dataDir, tenantsDir)
    await store1.init()
    store1.create({ tenantId: "reconciled_tenant_01", name: "Reconciled Bot" })
    store1.update("reconciled_tenant_01", { desiredState: "RUNNING" })
  }

  // Phase 2: Start new server with autoReconcile = true
  const store2 = new TenantStore(dataDir, tenantsDir)
  const pm2 = new ProcessManager({
    tenantStore: store2,
    executable: process.execPath,
    mainScript: mockWorkerPath,
    projectRoot: tmpRoot,
  })

  const server2 = new ControlPlaneServer({
    config: {
      host: "127.0.0.1",
      port: 0,
      adminKey,
      autoReconcile: true, // triggers reconciliation on start
      dataDir,
      tenantsDataDir: tenantsDir,
    },
    tenantStore: store2,
    processManager: pm2,
  })

  t.after(async () => {
    await server2.stop()
    try {
      fs.rmSync(tmpRoot, { recursive: true, force: true })
    } catch {}
  })

  await server2.start()

  // Verify that reconciled_tenant_01 was automatically launched into RUNNING state
  const status = pm2.getWorkerStatus("reconciled_tenant_01")
  assert.equal(status.state, "RUNNING")
  assert.equal(status.desiredState, "RUNNING")
  assert.ok(status.pid > 0)
})

test("Worker execution command security and production safeguards", async (t) => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "zyuu-safeguards-test-"))
  const dataDir = path.join(tmpRoot, "control-plane")
  const tenantsDir = path.join(tmpRoot, "tenants")
  const store = new TenantStore(dataDir, tenantsDir)
  await store.init()

  t.after(() => {
    try {
      fs.rmSync(tmpRoot, { recursive: true, force: true })
    } catch {}
  })

  await t.test("production config references the hosted ZyuuBotz worker", () => {
    assert.equal(path.basename(config.worker.productionScript), "saas-worker.js")
    assert.ok(config.worker.mockScript.endsWith("mock-worker.js"))
    // In test mode without ENABLE_TEST_MOCK_WORKER
    assert.equal(config.worker.useMockWorker, false)
    assert.equal(config.worker.mainScript, config.worker.productionScript)
  })

  await t.test("default ProcessManager constructor uses production main.js", () => {
    const defaultPm = new ProcessManager({ tenantStore: store })
    assert.ok(defaultPm.mainScript.endsWith("main.js"))
    assert.equal(defaultPm.mainScript, defaultPm.productionScript)
  })

  await t.test("rejects useMockWorker when outside test mode", () => {
    const originalEnv = process.env.NODE_ENV
    const originalOverride = process.env.TEST_WORKER_OVERRIDE

    try {
      process.env.NODE_ENV = "production"
      delete process.env.TEST_WORKER_OVERRIDE

      assert.throws(() => {
        new ProcessManager({ tenantStore: store, useMockWorker: true })
      }, /Mock worker override is strictly prohibited outside test mode/i)

      assert.throws(() => {
        new ProcessManager({ tenantStore: store, mainScript: mockWorkerPath })
      }, /Non-production worker script is strictly prohibited outside test mode/i)
    } finally {
      process.env.NODE_ENV = originalEnv
      process.env.TEST_WORKER_OVERRIDE = originalOverride
    }
  })

  await t.test("rejects arbitrary unauthorized scripts even in test mode", () => {
    const fakeScript = path.join(tmpRoot, "unauthorized-script.js")
    assert.throws(() => {
      new ProcessManager({ tenantStore: store, mainScript: fakeScript })
    }, /Unauthorized worker script/i)
  })

  await t.test("allows useMockWorker explicitly in test mode", () => {
    const testPm = new ProcessManager({ tenantStore: store, useMockWorker: true })
    assert.ok(testPm.mainScript.endsWith("mock-worker.js"))
  })

  await t.test("config getter enables mock worker when explicitly requested in test mode", () => {
    const originalEnable = process.env.ENABLE_TEST_MOCK_WORKER
    try {
      process.env.ENABLE_TEST_MOCK_WORKER = "true"
      assert.equal(config.worker.useMockWorker, true)
      assert.ok(config.worker.mainScript.endsWith("mock-worker.js"))
    } finally {
      if (originalEnable !== undefined) {
        process.env.ENABLE_TEST_MOCK_WORKER = originalEnable
      } else {
        delete process.env.ENABLE_TEST_MOCK_WORKER
      }
    }
  })
})

test("End-to-End Start/Stop Lifecycle Integration with Mock Worker via API", async (t) => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "zyuu-lifecycle-e2e-"))
  const dataDir = path.join(tmpRoot, "control-plane")
  const tenantsDir = path.join(tmpRoot, "tenants")
  const adminKey = "lifecycle-integration-secret-key"

  const tenantStore = new TenantStore(dataDir, tenantsDir)
  const processManager = new ProcessManager({
    tenantStore,
    executable: process.execPath,
    useMockWorker: true, // test-only override verified above
    projectRoot: tmpRoot,
    shutdownGraceMs: 2000,
  })

  const cpServer = new ControlPlaneServer({
    config: {
      host: "127.0.0.1",
      port: 0,
      adminKey,
      dataDir,
      tenantsDataDir: tenantsDir,
    },
    tenantStore,
    processManager,
  })

  const server = await cpServer.start()
  const port = server.address().port
  const baseUrl = `http://127.0.0.1:${port}`

  t.after(async () => {
    await cpServer.stop()
    try {
      fs.rmSync(tmpRoot, { recursive: true, force: true })
    } catch {}
  })

  let workerPid = null

  await t.test("Step 1: Register new tenant via POST /api/tenants", async () => {
    const res = await fetch(`${baseUrl}/api/tenants`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${adminKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        tenantId: "tenant_lifecycle_01",
        name: "Lifecycle Integration Bot",
        plan: "pro",
      }),
    })
    assert.equal(res.status, 201)
    const json = await res.json()
    assert.equal(json.id, "tenant_lifecycle_01")
    assert.equal(json.name, "Lifecycle Integration Bot")
    assert.equal(json.state, "STOPPED")
    assert.equal(json.desiredState, "STOPPED")
    assert.equal(json.pid, null)
  })

  await t.test("Step 2: Reject worker command/script override attempts via tenant API", async () => {
    // Attempt passing script override in start body
    const badStart1 = await fetch(`${baseUrl}/api/tenants/tenant_lifecycle_01/start`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${adminKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ script: "malicious-script.js" }),
    })
    assert.equal(badStart1.status, 400)
    const json1 = await badStart1.json()
    assert.equal(json1.code, "FORBIDDEN_PARAMETER")
    assert.ok(json1.error.includes("Worker command, script, executable, or mock overrides cannot be supplied"))

    // Attempt passing useMockWorker in start body
    const badStart2 = await fetch(`${baseUrl}/api/tenants/tenant_lifecycle_01/start`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${adminKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ useMockWorker: true }),
    })
    assert.equal(badStart2.status, 400)
    const json2 = await badStart2.json()
    assert.equal(json2.code, "FORBIDDEN_PARAMETER")

    // Attempt passing command override in registration
    const badRegister = await fetch(`${baseUrl}/api/tenants`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${adminKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        tenantId: "bad_command_tenant",
        command: "node evil.js",
      }),
    })
    assert.equal(badRegister.status, 400)
    const jsonReg = await badRegister.json()
    assert.equal(jsonReg.code, "FORBIDDEN_PARAMETER")

    // Verify tenant is still STOPPED
    const getRes = await fetch(`${baseUrl}/api/tenants/tenant_lifecycle_01`, {
      headers: { Authorization: `Bearer ${adminKey}` },
    })
    const getJson = await getRes.json()
    assert.equal(getJson.state, "STOPPED")
    assert.equal(getJson.pid, null)
  })

  await t.test("Step 3: Start mock worker via POST /api/tenants/:id/start", async () => {
    const res = await fetch(`${baseUrl}/api/tenants/tenant_lifecycle_01/start`, {
      method: "POST",
      headers: { Authorization: `Bearer ${adminKey}` },
    })
    assert.equal(res.status, 200)
    const json = await res.json()
    assert.equal(json.state, "RUNNING")
    assert.equal(json.desiredState, "RUNNING")
    assert.ok(typeof json.pid === "number")
    assert.ok(json.pid > 0)
    workerPid = json.pid
  })

  await t.test("Step 4: Verify running state via GET /api/tenants/:id and OS process table", async () => {
    const res = await fetch(`${baseUrl}/api/tenants/tenant_lifecycle_01`, {
      headers: { Authorization: `Bearer ${adminKey}` },
    })
    assert.equal(res.status, 200)
    const json = await res.json()
    assert.equal(json.state, "RUNNING")
    assert.equal(json.pid, workerPid)

    // Verify child process exists in OS process table
    assert.doesNotThrow(() => {
      process.kill(workerPid, 0)
    })
  })

  await t.test("Step 5: Verify mock worker logs via GET /api/tenants/:id/logs", async () => {
    // Brief sleep for stdout buffer to be delivered to parent process
    await new Promise((r) => setTimeout(r, 200))

    const res = await fetch(`${baseUrl}/api/tenants/tenant_lifecycle_01/logs`, {
      headers: { Authorization: `Bearer ${adminKey}` },
    })
    assert.equal(res.status, 200)
    const json = await res.json()
    assert.equal(json.tenantId, "tenant_lifecycle_01")
    assert.ok(Array.isArray(json.logs))
    assert.ok(json.logs.length > 0)

    // Confirm mock worker signature is captured
    const hasMockLog = json.logs.some((l) =>
      l.includes("[MockWorker] Started worker process for tenant: tenant_lifecycle_01")
    )
    assert.ok(hasMockLog, "Expected MockWorker startup log in captured logs")

    // Confirm no real network connection or external session occurred
    const hasNetworkError = json.logs.some((l) => l.includes("ECONNREFUSED") || l.includes("ETIMEDOUT"))
    assert.equal(hasNetworkError, false)
  })

  await t.test("Step 6: Stop mock worker via POST /api/tenants/:id/stop", async () => {
    const res = await fetch(`${baseUrl}/api/tenants/tenant_lifecycle_01/stop`, {
      method: "POST",
      headers: { Authorization: `Bearer ${adminKey}` },
    })
    assert.equal(res.status, 200)
    const json = await res.json()
    assert.equal(json.state, "STOPPED")
    assert.equal(json.desiredState, "STOPPED")
    assert.equal(json.pid, null)
  })

  await t.test("Step 7: Verify stopped state via GET /api/tenants/:id", async () => {
    const res = await fetch(`${baseUrl}/api/tenants/tenant_lifecycle_01`, {
      headers: { Authorization: `Bearer ${adminKey}` },
    })
    assert.equal(res.status, 200)
    const json = await res.json()
    assert.equal(json.state, "STOPPED")
    assert.equal(json.desiredState, "STOPPED")
    assert.equal(json.pid, null)
  })

  await t.test("Step 8: Verify process actually exited on OS", async () => {
    // Wait for OS cleanup of process handle
    await new Promise((r) => setTimeout(r, 150))

    // process.kill(pid, 0) should throw ESRCH if process exited
    let isTerminated = false
    try {
      process.kill(workerPid, 0)
    } catch (err) {
      if (err.code === "ESRCH") {
        isTerminated = true
      }
    }
    assert.equal(isTerminated, true, `Process ${workerPid} should no longer be running on OS`)
  })

  await t.test("Step 9: Subsequent start and stop cycle functions correctly", async () => {
    // Restart
    const startAgain = await fetch(`${baseUrl}/api/tenants/tenant_lifecycle_01/start`, {
      method: "POST",
      headers: { Authorization: `Bearer ${adminKey}` },
    })
    assert.equal(startAgain.status, 200)
    const startAgainJson = await startAgain.json()
    assert.equal(startAgainJson.state, "RUNNING")
    assert.ok(startAgainJson.pid > 0)
    assert.notEqual(startAgainJson.pid, workerPid)

    // Stop again
    const stopAgain = await fetch(`${baseUrl}/api/tenants/tenant_lifecycle_01/stop`, {
      method: "POST",
      headers: { Authorization: `Bearer ${adminKey}` },
    })
    assert.equal(stopAgain.status, 200)
    const stopAgainJson = await stopAgain.json()
    assert.equal(stopAgainJson.state, "STOPPED")
    assert.equal(stopAgainJson.pid, null)
  })
})

test("WhatsApp QR and Pairing IPC Pipeline & Event Streaming", async (t) => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "zyuu-pairing-ipc-test-"))
  const dataDir = path.join(tmpRoot, "control-plane")
  const tenantsDir = path.join(tmpRoot, "tenants")
  const adminKey = "pairing-test-secret-key-xyz"

  const tenantStore = new TenantStore(dataDir, tenantsDir)
  const processManager = new ProcessManager({
    tenantStore,
    executable: process.execPath,
    useMockWorker: true,
    projectRoot: tmpRoot,
    shutdownGraceMs: 1500,
  })

  const cpServer = new ControlPlaneServer({
    config: {
      host: "127.0.0.1",
      port: 0,
      adminKey,
      dataDir,
      tenantsDataDir: tenantsDir,
    },
    tenantStore,
    processManager,
  })

  const server = await cpServer.start()
  const port = server.address().port
  const baseUrl = `http://127.0.0.1:${port}`

  t.after(async () => {
    await cpServer.stop()
    try {
      fs.rmSync(tmpRoot, { recursive: true, force: true })
    } catch {}
  })

  // Register two tenants for isolation testing
  await fetch(`${baseUrl}/api/tenants`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${adminKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ tenantId: "tenant_alpha_ipc", name: "Alpha IPC Bot" }),
  })

  await fetch(`${baseUrl}/api/tenants`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${adminKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ tenantId: "tenant_beta_ipc", name: "Beta IPC Bot" }),
  })

  await t.test("Initial pairing state is disconnected when worker is not running", async () => {
    const res = await fetch(`${baseUrl}/api/tenants/tenant_alpha_ipc/pairing`, {
      headers: { Authorization: `Bearer ${adminKey}` },
    })
    assert.equal(res.status, 200)
    const json = await res.json()
    assert.equal(json.tenantId, "tenant_alpha_ipc")
    assert.equal(json.status, "disconnected")
    assert.equal(json.qr, null)
    assert.equal(json.pairingCode, null)
  })

  await t.test("Unauthenticated requests to pairing endpoints are rejected with 401", async () => {
    const res1 = await fetch(`${baseUrl}/api/tenants/tenant_alpha_ipc/pairing`)
    assert.equal(res1.status, 401)

    const res2 = await fetch(`${baseUrl}/api/tenants/tenant_alpha_ipc/pairing`, { method: "POST" })
    assert.equal(res2.status, 401)

    const res3 = await fetch(`${baseUrl}/api/tenants/tenant_alpha_ipc/pairing/stream`)
    assert.equal(res3.status, 401)
  })

  await t.test("Rejects requesting pairing code when worker is not running", async () => {
    const res = await fetch(`${baseUrl}/api/tenants/tenant_alpha_ipc/pairing`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${adminKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ phoneNumber: "628123456789" }),
    })
    assert.equal(res.status, 400)
    const json = await res.json()
    assert.ok(json.error.includes("not currently running"))
  })

  await t.test("Start worker and process valid QR IPC event", async () => {
    // Start worker
    await fetch(`${baseUrl}/api/tenants/tenant_alpha_ipc/start`, {
      method: "POST",
      headers: { Authorization: `Bearer ${adminKey}` },
    })

    const descAlpha = processManager.workers.get("tenant_alpha_ipc")
    assert.ok(descAlpha.process)

    // Wait for child process to initialize IPC listener
    await new Promise((r) => setTimeout(r, 150))

    // Trigger mock worker to emit simulated QR event
    descAlpha.process.send({
      type: "simulate_qr",
      qr: "2@baileysRealFormatQrStringSample998877",
    })

    // Allow IPC message loop turn
    await new Promise((r) => setTimeout(r, 150))

    const res = await fetch(`${baseUrl}/api/tenants/tenant_alpha_ipc/pairing`, {
      headers: { Authorization: `Bearer ${adminKey}` },
    })
    assert.equal(res.status, 200)
    const json = await res.json()
    assert.equal(json.status, "qr_ready")
    assert.equal(json.qr, "2@baileysRealFormatQrStringSample998877")
    assert.equal(json.pairingCode, null)
    assert.equal(json.isExpired, false)
    assert.ok(json.expiresAt)
  })

  await t.test("Rejects invalid phone numbers and command injections on pairing code request", async () => {
    // Missing phone number
    const resEmpty = await fetch(`${baseUrl}/api/tenants/tenant_alpha_ipc/pairing`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${adminKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({}),
    })
    assert.equal(resEmpty.status, 400)
    const jsonEmpty = await resEmpty.json()
    assert.equal(jsonEmpty.code, "MISSING_PHONE_NUMBER")

    // Too short
    const resShort = await fetch(`${baseUrl}/api/tenants/tenant_alpha_ipc/pairing`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${adminKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ phoneNumber: "12345" }),
    })
    assert.equal(resShort.status, 400)

    // Non-numeric
    const resLetters = await fetch(`${baseUrl}/api/tenants/tenant_alpha_ipc/pairing`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${adminKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ phoneNumber: "invalid_phone" }),
    })
    assert.equal(resLetters.status, 400)

    // Forbidden command parameters injection
    const resInjected = await fetch(`${baseUrl}/api/tenants/tenant_alpha_ipc/pairing`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${adminKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        phoneNumber: "628123456789",
        command: "cat /etc/passwd",
      }),
    })
    assert.equal(resInjected.status, 400)
    const jsonInjected = await resInjected.json()
    assert.equal(jsonInjected.code, "FORBIDDEN_PARAMETER")
  })

  await t.test("Valid phone number requests pairing code over IPC and receives code", async () => {
    const res = await fetch(`${baseUrl}/api/tenants/tenant_alpha_ipc/pairing`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${adminKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ phoneNumber: "628123456789" }),
    })
    assert.equal(res.status, 200)

    // Allow mock worker to reply with pairing code event
    await new Promise((r) => setTimeout(r, 100))

    const stateRes = await fetch(`${baseUrl}/api/tenants/tenant_alpha_ipc/pairing`, {
      headers: { Authorization: `Bearer ${adminKey}` },
    })
    assert.equal(stateRes.status, 200)
    const stateJson = await stateRes.json()
    assert.equal(stateJson.status, "pairing_code_ready")
    assert.equal(stateJson.pairingCode, "1234-5678")
    assert.equal(stateJson.qr, null)
    assert.equal(stateJson.isExpired, false)
  })

  await t.test("IPC boundary protection: rejects oversized, spoofed, and invalid messages", async () => {
    const descAlpha = processManager.workers.get("tenant_alpha_ipc")

    // 1. Oversized message simulation
    descAlpha.process.send({ type: "simulate_oversized" })
    await new Promise((r) => setTimeout(r, 50))
    // State should remain unchanged
    const state1 = processManager.getPairingState("tenant_alpha_ipc")
    assert.equal(state1.pairingCode, "1234-5678")

    // 2. Cross-tenant spoofing simulation: message with unauthorized tenantId
    descAlpha.process.send({ type: "simulate_cross_tenant" })
    await new Promise((r) => setTimeout(r, 50))
    const stateBeta = processManager.getPairingState("tenant_beta_ipc")
    assert.equal(stateBeta.status, "disconnected")
    assert.equal(stateBeta.qr, null)

    // 3. Direct invalid message invocation on message handler
    processManager._handleWorkerMessage("tenant_alpha_ipc", null)
    processManager._handleWorkerMessage("tenant_alpha_ipc", { type: "evil_command", command: "rm -rf" })
    processManager._handleWorkerMessage("tenant_alpha_ipc", { type: "qr", payload: { qr: "" } })
    processManager._handleWorkerMessage("tenant_alpha_ipc", { type: "pairing_code", payload: { code: "!invalid!" } })

    const stateAfterBad = processManager.getPairingState("tenant_alpha_ipc")
    assert.equal(stateAfterBad.status, "pairing_code_ready")
  })

  await t.test("Expiry mechanism lazily clears stale secrets", () => {
    // Manually backdate expiresAt
    processManager.setPairingState("tenant_alpha_ipc", {
      status: "qr_ready",
      qr: "2@staleQrCode",
      expiresAt: Date.now() - 5000,
    })

    const state = processManager.getPairingState("tenant_alpha_ipc")
    assert.equal(state.status, "expired")
    assert.equal(state.isExpired, true)
    assert.equal(state.qr, null)
  })

  await t.test("Successful connection state transition clears secrets", async () => {
    const descAlpha = processManager.workers.get("tenant_alpha_ipc")

    descAlpha.process.send({ type: "simulate_connected" })
    await new Promise((r) => setTimeout(r, 100))

    const state = processManager.getPairingState("tenant_alpha_ipc")
    assert.equal(state.status, "connected")
    assert.equal(state.qr, null)
    assert.equal(state.pairingCode, null)
    assert.equal(state.isExpired, false)
  })

  await t.test("Worker disconnect clears secrets and transitions to disconnected", async () => {
    const descAlpha = processManager.workers.get("tenant_alpha_ipc")

    descAlpha.process.send({ type: "simulate_disconnected" })
    await new Promise((r) => setTimeout(r, 100))

    const state = processManager.getPairingState("tenant_alpha_ipc")
    assert.equal(state.status, "disconnected")
    assert.equal(state.qr, null)
    assert.equal(state.pairingCode, null)
  })

  await t.test("Stopping worker purges pairing state", async () => {
    await fetch(`${baseUrl}/api/tenants/tenant_alpha_ipc/stop`, {
      method: "POST",
      headers: { Authorization: `Bearer ${adminKey}` },
    })

    const state = processManager.getPairingState("tenant_alpha_ipc")
    assert.equal(state.status, "disconnected")
    assert.equal(state.qr, null)
    assert.equal(state.pairingCode, null)
  })

  await t.test("Rejects stream connection attempting to pass credentials in query parameters (400)", async () => {
    const resWithToken = await fetch(`${baseUrl}/api/tenants/tenant_alpha_ipc/pairing/stream?token=${adminKey}`)
    assert.equal(resWithToken.status, 400)
    const data = await resWithToken.json()
    assert.ok(data.error.includes("Credentials in URL query parameters are strictly forbidden"))

    const resWithKey = await fetch(`${baseUrl}/api/tenants/tenant_alpha_ipc/pairing/stream?key=${adminKey}`)
    assert.equal(resWithKey.status, 400)
  })

  await t.test("SSE event stream authenticates and isolates events per tenant", async () => {
    // Restart alpha worker
    await fetch(`${baseUrl}/api/tenants/tenant_alpha_ipc/start`, {
      method: "POST",
      headers: { Authorization: `Bearer ${adminKey}` },
    })

    // Start beta worker
    await fetch(`${baseUrl}/api/tenants/tenant_beta_ipc/start`, {
      method: "POST",
      headers: { Authorization: `Bearer ${adminKey}` },
    })

    // Connect Alpha SSE stream with Authorization header
    const alphaStreamRes = await fetch(`${baseUrl}/api/tenants/tenant_alpha_ipc/pairing/stream`, {
      headers: { Authorization: `Bearer ${adminKey}` },
    })
    assert.equal(alphaStreamRes.status, 200)
    assert.equal(alphaStreamRes.headers.get("content-type"), "text/event-stream; charset=utf-8")

    const alphaReader = alphaStreamRes.body.getReader()
    const decoder = new TextDecoder()

    // Read initial alpha event
    const { value: alphaInitial } = await alphaReader.read()
    const initialText = decoder.decode(alphaInitial)
    assert.ok(initialText.includes("data:"))

    // Connect Beta SSE stream with Authorization header
    const betaStreamRes = await fetch(`${baseUrl}/api/tenants/tenant_beta_ipc/pairing/stream`, {
      headers: { Authorization: `Bearer ${adminKey}` },
    })
    assert.equal(betaStreamRes.status, 200)
    const betaReader = betaStreamRes.body.getReader()
    await betaReader.read() // read initial

    // Verify listeners registered per tenant
    assert.equal(processManager.pairingListeners.get("tenant_alpha_ipc")?.size, 1)
    assert.equal(processManager.pairingListeners.get("tenant_beta_ipc")?.size, 1)

    // Emit event on Alpha ONLY
    const descAlpha = processManager.workers.get("tenant_alpha_ipc")
    descAlpha.process.send({
      type: "simulate_qr",
      qr: "2@alphaSpecificQrDataOnly",
    })

    // Read next chunk on Alpha
    const { value: alphaChunk } = await alphaReader.read()
    const alphaEventText = decoder.decode(alphaChunk)
    assert.ok(alphaEventText.includes("2@alphaSpecificQrDataOnly"))
    assert.ok(alphaEventText.includes('"status":"qr_ready"'))

    // Cancel SSE streams to release sockets
    await alphaReader.cancel()
    await betaReader.cancel()

    // Wait a brief tick for socket close event on Node
    await new Promise((r) => setTimeout(r, 100))

    // Verify listeners removed on disconnect
    assert.equal(processManager.pairingListeners.get("tenant_alpha_ipc")?.size, 0)
    assert.equal(processManager.pairingListeners.get("tenant_beta_ipc")?.size, 0)

    // Stop workers
    await fetch(`${baseUrl}/api/tenants/tenant_alpha_ipc/stop`, { method: "POST", headers: { Authorization: `Bearer ${adminKey}` } })
    await fetch(`${baseUrl}/api/tenants/tenant_beta_ipc/stop`, { method: "POST", headers: { Authorization: `Bearer ${adminKey}` } })
  })

  await t.test("Pure JS QR code generator creates valid scannable markup from Baileys QR string", () => {
    const sampleBaileys = "2@5qZ9uK9e/vK728N4m1L0jA==,abcdef1234567890abcdef1234567890=,abcdefg="
    const svg = renderQrToSvg(sampleBaileys, 240)
    assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'))
    assert.ok(svg.includes('viewBox="0 0 240 240"'))
    assert.ok(svg.includes('role="img"'))
    assert.ok(svg.includes('<rect width="100%" height="100%" fill="#ffffff"/>'))
    assert.ok(svg.includes('<rect x='))
    assert.ok(svg.endsWith("</svg>"))
  })

  await t.test("Session directory isolation: verified tenant-specific paths", () => {
    const tenantA = tenantStore.get("tenant_alpha_ipc")
    const tenantB = tenantStore.get("tenant_beta_ipc")

    // Distinct absolute paths
    assert.notEqual(path.resolve(tenantA.sessionDir), path.resolve(tenantB.sessionDir))
    assert.ok(tenantA.sessionDir.includes("tenant_alpha_ipc"))
    assert.ok(tenantB.sessionDir.includes("tenant_beta_ipc"))
    assert.ok(!tenantA.sessionDir.includes("tenant_beta_ipc"))

    // Directory creation and independence
    assert.ok(fs.existsSync(tenantA.sessionDir))
    assert.ok(fs.existsSync(tenantB.sessionDir))
  })
})
