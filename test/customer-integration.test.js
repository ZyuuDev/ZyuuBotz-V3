// Explicitly enable test mode for test suites
process.env.NODE_ENV = "test"
process.env.TEST_WORKER_OVERRIDE = "true"
process.env.ENABLE_TEST_MOCK_WORKER = "true"

import test from "node:test"
import assert from "node:assert/strict"
import path from "node:path"
import fs from "node:fs"
import os from "node:os"
import crypto from "node:crypto"
import { fileURLToPath } from "node:url"

import { TenantStore } from "../control-plane/tenant-store.js"
import { UserStore } from "../control-plane/user-store.js"
import { ProcessManager } from "../control-plane/process-manager.js"
import { ControlPlaneServer } from "../control-plane/server.js"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const mockWorkerPath = path.join(__dirname, "fixtures", "mock-worker.js")

test("Customer UserStore & Authentication Unit Suite", async (t) => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "zyuu-userstore-test-"))
  const userStore = new UserStore(tmpRoot)
  await userStore.init()

  t.after(() => {
    try {
      fs.rmSync(tmpRoot, { recursive: true, force: true })
    } catch {}
  })

  await t.test("registers user with salted scrypt hash and strips sensitive fields", () => {
    const user = userStore.register({
      username: "alice_bot",
      email: "alice@example.com",
      password: "secretpassword123",
      displayName: "Alice",
    })

    assert.ok(user.id.startsWith("usr_"))
    assert.equal(user.username, "alice_bot")
    assert.equal(user.email, "alice@example.com")
    assert.equal(user.displayName, "Alice")
    assert.equal(user.role, "customer")
    assert.equal(user.passwordHash, undefined)
    assert.equal(user.salt, undefined)
  })

  await t.test("rejects duplicate username (case-insensitive)", () => {
    assert.throws(
      () => {
        userStore.register({
          username: "ALICE_BOT",
          email: "another_alice@example.com",
          password: "password123",
        })
      },
      { statusCode: 409 }
    )
  })

  await t.test("rejects duplicate email (case-insensitive)", () => {
    assert.throws(
      () => {
        userStore.register({
          username: "bob_unique",
          email: "ALICE@EXAMPLE.COM",
          password: "password123",
        })
      },
      { statusCode: 409 }
    )
  })

  await t.test("authenticates successfully with username or email", () => {
    const byUser = userStore.authenticate("alice_bot", "secretpassword123")
    assert.ok(byUser)
    assert.equal(byUser.username, "alice_bot")

    const byEmail = userStore.authenticate("alice@example.com", "secretpassword123")
    assert.ok(byEmail)
    assert.equal(byEmail.username, "alice_bot")
  })

  await t.test("rejects authentication on wrong password or missing user", () => {
    const badPw = userStore.authenticate("alice_bot", "wrongpassword")
    assert.equal(badPw, null)

    const noUser = userStore.authenticate("nonexistent_user", "somepassword")
    assert.equal(noUser, null)
  })

  await t.test("creates, validates, and expires sessions cleanly", () => {
    const user = userStore.authenticate("alice_bot", "secretpassword123")
    const session = userStore.createSession(user.id, 1000) // 1 second lifetime

    assert.equal(typeof session.token, "string")
    assert.equal(session.token.length, 64)

    const valid = userStore.validateSession(session.token)
    assert.ok(valid)
    assert.equal(valid.user.id, user.id)

    // Expired session returns null
    const expiredSession = userStore.createSession(user.id, -1000)
    const afterExpiry = userStore.validateSession(expiredSession.token)
    assert.equal(afterExpiry, null)
  })

  await t.test("deletes session upon logout", () => {
    const user = userStore.authenticate("alice_bot", "secretpassword123")
    const session = userStore.createSession(user.id)
    assert.ok(userStore.validateSession(session.token))

    const deleted = userStore.deleteSession(session.token)
    assert.equal(deleted, true)
    assert.equal(userStore.validateSession(session.token), null)
  })
})

test("Customer API & Multi-Tenant Isolation Suite", async (t) => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "zyuu-cust-api-test-"))
  const dataDir = path.join(tmpRoot, "control-plane")
  const tenantsDir = path.join(tmpRoot, "tenants")
  const adminKey = "platform-super-admin-secret-key-12345"

  const tenantStore = new TenantStore(dataDir, tenantsDir)
  const userStore = new UserStore(dataDir)
  const processManager = new ProcessManager({
    tenantStore,
    executable: process.execPath,
    mainScript: mockWorkerPath,
    projectRoot: path.resolve(__dirname, ".."),
    maxCrashes: 3,
    crashWindowMs: 5000,
    backoffBaseMs: 100,
    backoffMaxMs: 500,
    maxLogLines: 50,
    shutdownGraceMs: 1000,
  })

  const cpServer = new ControlPlaneServer({
    config: {
      dataDir,
      tenantsDataDir: tenantsDir,
      host: "127.0.0.1",
      port: 0,
      adminKey,
      allowedOrigins: ["http://127.0.0.1:5173"],
      worker: {
        executable: process.execPath,
        productionScript: path.resolve(__dirname, "..", "main.js"),
        mockScript: mockWorkerPath,
        isTestMode: true,
        useMockWorker: true,
        mainScript: mockWorkerPath,
        maxCrashes: 3,
        crashWindowMs: 5000,
        backoffBaseMs: 100,
        backoffMaxMs: 500,
        maxLogLines: 50,
        shutdownGraceMs: 1000,
      },
    },
    tenantStore,
    userStore,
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

  let customerAToken = null
  let customerAId = null
  let tenantAId = null

  let customerBToken = null
  let customerBId = null
  let tenantBId = null

  await t.test("POST /api/customer/register successfully creates user and provisions initial bot", async () => {
    const res = await fetch(`${baseUrl}/api/customer/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: "customer_a",
        email: "customer_a@example.com",
        password: "secure_password_123",
        displayName: "Customer Alpha",
        botName: "Alpha Store Bot",
      }),
    })

    assert.equal(res.status, 201)
    const data = await res.json()
    assert.ok(data.token)
    assert.equal(data.user.username, "customer_a")
    assert.equal(data.user.passwordHash, undefined)
    assert.ok(data.tenant.id)
    assert.equal(data.tenant.name, "Alpha Store Bot")

    customerAToken = data.token
    customerAId = data.user.id
    tenantAId = data.tenant.id
  })

  await t.test("POST /api/customer/register rejects duplicate registration with 409", async () => {
    const res = await fetch(`${baseUrl}/api/customer/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: "customer_a",
        email: "other_email@example.com",
        password: "secure_password_123",
      }),
    })

    assert.equal(res.status, 409)
    const data = await res.json()
    assert.equal(data.code, "CONFLICT")
  })

  await t.test("Register customer B successfully", async () => {
    const res = await fetch(`${baseUrl}/api/customer/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: "customer_b",
        email: "customer_b@example.com",
        password: "secure_password_456",
        displayName: "Customer Bravo",
        botName: "Bravo Business Bot",
      }),
    })

    assert.equal(res.status, 201)
    const data = await res.json()
    customerBToken = data.token
    customerBId = data.user.id
    tenantBId = data.tenant.id
  })

  await t.test("POST /api/customer/login succeeds with username and email", async () => {
    const loginUserRes = await fetch(`${baseUrl}/api/customer/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        usernameOrEmail: "customer_a",
        password: "secure_password_123",
      }),
    })
    assert.equal(loginUserRes.status, 200)
    const dataA = await loginUserRes.json()
    assert.ok(dataA.token)
    assert.equal(dataA.tenants.length, 1)
    assert.equal(dataA.tenants[0].id, tenantAId)

    const loginEmailRes = await fetch(`${baseUrl}/api/customer/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        usernameOrEmail: "customer_a@example.com",
        password: "secure_password_123",
      }),
    })
    assert.equal(loginEmailRes.status, 200)
  })

  await t.test("POST /api/customer/login rejects invalid credentials with 401", async () => {
    const res = await fetch(`${baseUrl}/api/customer/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        usernameOrEmail: "customer_a",
        password: "wrong_password",
      }),
    })
    assert.equal(res.status, 401)
    const data = await res.json()
    assert.equal(data.code, "INVALID_CREDENTIALS")
  })

  await t.test("GET /api/customer/me returns authenticated customer profile and tenants", async () => {
    const res = await fetch(`${baseUrl}/api/customer/me`, {
      headers: { Authorization: `Bearer ${customerAToken}` },
    })
    assert.equal(res.status, 200)
    const data = await res.json()
    assert.equal(data.user.id, customerAId)
    assert.equal(data.tenants.length, 1)
    assert.equal(data.tenants[0].id, tenantAId)
  })

  await t.test("Rejects customer token in query params with 400 Bad Request", async () => {
    const res = await fetch(`${baseUrl}/api/customer/me?token=${customerAToken}`)
    assert.equal(res.status, 400)
  })

  await t.test("Customer cannot access platform admin endpoints (Role Segregation)", async () => {
    const res = await fetch(`${baseUrl}/api/tenants`, {
      headers: { Authorization: `Bearer ${customerAToken}` },
    })
    assert.equal(res.status, 403)
    const data = await res.json()
    assert.equal(data.code, "FORBIDDEN")
  })

  await t.test("Admin key can access platform admin endpoints", async () => {
    const res = await fetch(`${baseUrl}/api/tenants`, {
      headers: { Authorization: `Bearer ${adminKey}` },
    })
    assert.equal(res.status, 200)
    const data = await res.json()
    assert.ok(Array.isArray(data))
    assert.equal(data.length, 2) // Both tenantA and tenantB
  })

  await t.test("STRICT MULTI-TENANT ISOLATION: Customer B cannot access or modify Customer A's tenant", async () => {
    // 1. Details check
    const getRes = await fetch(`${baseUrl}/api/customer/tenants/${tenantAId}`, {
      headers: { Authorization: `Bearer ${customerBToken}` },
    })
    assert.equal(getRes.status, 403)
    const getJson = await getRes.json()
    assert.equal(getJson.code, "FORBIDDEN")

    // 2. Start worker attempt
    const startRes = await fetch(`${baseUrl}/api/customer/tenants/${tenantAId}/start`, {
      method: "POST",
      headers: { Authorization: `Bearer ${customerBToken}` },
    })
    assert.equal(startRes.status, 403)

    // 3. Stop worker attempt
    const stopRes = await fetch(`${baseUrl}/api/customer/tenants/${tenantAId}/stop`, {
      method: "POST",
      headers: { Authorization: `Bearer ${customerBToken}` },
    })
    assert.equal(stopRes.status, 403)

    // 4. Logs attempt
    const logsRes = await fetch(`${baseUrl}/api/customer/tenants/${tenantAId}/logs`, {
      headers: { Authorization: `Bearer ${customerBToken}` },
    })
    assert.equal(logsRes.status, 403)

    // 5. Pairing attempt
    const pairingRes = await fetch(`${baseUrl}/api/customer/tenants/${tenantAId}/pairing`, {
      headers: { Authorization: `Bearer ${customerBToken}` },
    })
    assert.equal(pairingRes.status, 403)
  })

  await t.test("Customer A can manage their own tenant worker lifecycle safely", async () => {
    // Start worker
    const startRes = await fetch(`${baseUrl}/api/customer/tenants/${tenantAId}/start`, {
      method: "POST",
      headers: { Authorization: `Bearer ${customerAToken}` },
    })
    assert.equal(startRes.status, 200)
    const startJson = await startRes.json()
    assert.ok(["STARTING", "RUNNING"].includes(startJson.state))

    // Wait briefly for mock worker logs
    await new Promise((r) => setTimeout(r, 200))

    // Read logs
    const logsRes = await fetch(`${baseUrl}/api/customer/tenants/${tenantAId}/logs`, {
      headers: { Authorization: `Bearer ${customerAToken}` },
    })
    assert.equal(logsRes.status, 200)
    const logsJson = await logsRes.json()
    assert.equal(logsJson.tenantId, tenantAId)
    assert.ok(Array.isArray(logsJson.logs))

    // Stop worker
    const stopRes = await fetch(`${baseUrl}/api/customer/tenants/${tenantAId}/stop`, {
      method: "POST",
      headers: { Authorization: `Bearer ${customerAToken}` },
    })
    assert.equal(stopRes.status, 200)
    const stopJson = await stopRes.json()
    assert.equal(stopJson.state, "STOPPED")
  })

  await t.test("Rejects command/executable injection attempts from customer start API", async () => {
    const res = await fetch(`${baseUrl}/api/customer/tenants/${tenantAId}/start`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${customerAToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        script: "/evil/path/script.js",
        command: "malicious-cmd",
      }),
    })
    assert.equal(res.status, 400)
    const json = await res.json()
    assert.equal(json.code, "FORBIDDEN_PARAMETER")
  })

  await t.test("GET /api/customer/system-features returns feature status without exposing secrets", async () => {
    const res = await fetch(`${baseUrl}/api/customer/system-features`, {
      headers: { Authorization: `Bearer ${customerAToken}` },
    })
    assert.equal(res.status, 200)
    const json = await res.json()
    assert.equal(json.totalFeatures, 7)
    assert.ok(Array.isArray(json.items))
    assert.equal(json.items.length, 7)
    for (const item of json.items) {
      assert.ok(typeof item.name === "string")
      assert.ok(typeof item.enabled === "boolean")
      assert.ok(typeof item.hint === "string")
      // Verify no secret values leaked
      assert.equal(item.apiKey, undefined)
      assert.equal(item.secret, undefined)
    }
  })

  await t.test("Customer B can start worker and request pairing code over IPC", async () => {
    // Start worker for customer B
    const startRes = await fetch(`${baseUrl}/api/customer/tenants/${tenantBId}/start`, {
      method: "POST",
      headers: { Authorization: `Bearer ${customerBToken}` },
    })
    assert.equal(startRes.status, 200)

    // Request pairing code with valid phone number
    const pairRes = await fetch(`${baseUrl}/api/customer/tenants/${tenantBId}/pairing`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${customerBToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ phoneNumber: "628987654321" }),
    })
    assert.equal(pairRes.status, 200)
    const pairJson = await pairRes.json()
    assert.equal(pairJson.tenantId, tenantBId)
    assert.equal(pairJson.pairingCode, "1234-5678")
    assert.equal(pairJson.status, "pairing_code_ready")

    // Check pairing state via GET
    const getPairRes = await fetch(`${baseUrl}/api/customer/tenants/${tenantBId}/pairing`, {
      headers: { Authorization: `Bearer ${customerBToken}` },
    })
    assert.equal(getPairRes.status, 200)
    const getPairJson = await getPairRes.json()
    assert.equal(getPairJson.pairingCode, "1234-5678")
  })

  await t.test("Propagates structured worker error over IPC to pairing state", async () => {
    const descB = processManager.workers.get(tenantBId)
    descB.process.send({
      type: "simulate_error",
      code: "CONNECTION_CLOSED",
      message: "Koneksi WhatsApp terputus sebelum kode pairing berhasil dibuat.",
    })

    await new Promise((r) => setTimeout(r, 100))

    const state = processManager.getPairingState(tenantBId)
    assert.equal(state.status, "error")
    assert.equal(state.errorCode, "CONNECTION_CLOSED")
    assert.ok(state.error.includes("Koneksi WhatsApp terputus"))
  })

  await t.test("Propagates logged_out 401 disconnect status accurately as reauth_required", async () => {
    const descB = processManager.workers.get(tenantBId)
    descB.process.send({ type: "simulate_logged_out" })

    await new Promise((r) => setTimeout(r, 100))

    const state = processManager.getPairingState(tenantBId)
    assert.equal(state.status, "reauth_required")
    assert.equal(state.reason, "logged_out")
    assert.equal(state.errorCode, "LOGGED_OUT")
    assert.ok(state.error.includes("Sesi WhatsApp"))
  })

  await t.test("POST /api/customer/logout invalidates session token immediately", async () => {
    const logoutRes = await fetch(`${baseUrl}/api/customer/logout`, {
      method: "POST",
      headers: { Authorization: `Bearer ${customerAToken}` },
    })
    assert.equal(logoutRes.status, 200)

    // Subsequent access with same token is rejected
    const checkRes = await fetch(`${baseUrl}/api/customer/me`, {
      headers: { Authorization: `Bearer ${customerAToken}` },
    })
    assert.equal(checkRes.status, 401)
  })
})
