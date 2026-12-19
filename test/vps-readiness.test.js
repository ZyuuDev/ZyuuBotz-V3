process.env.NODE_ENV = "test"
process.env.TEST_WORKER_OVERRIDE = "true"
process.env.ENABLE_TEST_MOCK_WORKER = "true"

import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { TenantStore } from "../control-plane/tenant-store.js"
import { UserStore } from "../control-plane/user-store.js"
import { ProcessManager } from "../control-plane/process-manager.js"
import { ControlPlaneServer } from "../control-plane/server.js"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const mockWorkerPath = path.join(__dirname, "fixtures", "mock-worker.js")

test("VPS Readiness: Restart recovery, resource limits, proxy rate-limit, and isolation", async (t) => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "zyuu-vps-test-"))
  const dataDir = path.join(tmpRoot, "control-plane")
  const tenantsDir = path.join(tmpRoot, "tenants")
  const adminKey = "vps-test-admin-secret-key-99999"

  t.after(() => {
    try {
      fs.rmSync(tmpRoot, { recursive: true, force: true })
    } catch {}
  })

  await t.test("graceful shutdown preserves desiredState=RUNNING and autoReconcile recovers workers", async () => {
    const store1 = new TenantStore(dataDir, tenantsDir)
    const users1 = new UserStore(dataDir)
    const pm1 = new ProcessManager({
      tenantStore: store1,
      executable: process.execPath,
      mainScript: mockWorkerPath,
      projectRoot: tmpRoot,
      maxActiveWorkers: 5,
      maxOldSpaceMb: 256,
      shutdownGraceMs: 1000,
    })
    const server1 = new ControlPlaneServer({
      config: {
        dataDir,
        tenantsDataDir: tenantsDir,
        host: "127.0.0.1",
        port: 0,
        adminKey,
        autoReconcile: true,
        trustProxy: true,
        maxTenantsPerUser: 2,
        allowedOrigins: ["https://panel.zyuubotz.test"],
      },
      tenantStore: store1,
      userStore: users1,
      processManager: pm1,
    })

    await server1.start()
    store1.create({ tenantId: "vps_recover_01", name: "Recover Bot" })
    const started = await pm1.startWorker("vps_recover_01")
    assert.equal(started.state, "RUNNING")
    assert.equal(started.desiredState, "RUNNING")

    await server1.stop()

    const persistedAfterShutdown = JSON.parse(fs.readFileSync(path.join(dataDir, "tenants.json"), "utf8"))
    assert.equal(persistedAfterShutdown.tenants.vps_recover_01.desiredState, "RUNNING")

    const store2 = new TenantStore(dataDir, tenantsDir)
    const users2 = new UserStore(dataDir)
    const pm2 = new ProcessManager({
      tenantStore: store2,
      executable: process.execPath,
      mainScript: mockWorkerPath,
      projectRoot: tmpRoot,
      maxActiveWorkers: 5,
      maxOldSpaceMb: 256,
      shutdownGraceMs: 1000,
    })
    const server2 = new ControlPlaneServer({
      config: {
        dataDir,
        tenantsDataDir: tenantsDir,
        host: "127.0.0.1",
        port: 0,
        adminKey,
        autoReconcile: true,
      },
      tenantStore: store2,
      userStore: users2,
      processManager: pm2,
    })

    await server2.start()
    try {
      const recovered = pm2.getWorkerStatus("vps_recover_01")
      assert.equal(recovered.state, "RUNNING")
      assert.ok(recovered.pid > 0)
    } finally {
      await server2.stop()
    }
  })

  await t.test("enforces maxActiveWorkers, maxTenantsPerUser, customer error responses, SSE CORS, and proxy IP isolation", async () => {
    const capRoot = fs.mkdtempSync(path.join(os.tmpdir(), "zyuu-vps-cap-"))
    const capData = path.join(capRoot, "control-plane")
    const capTenants = path.join(capRoot, "tenants")

    const tenantStore = new TenantStore(capData, capTenants)
    const userStore = new UserStore(capData)
    const processManager = new ProcessManager({
      tenantStore,
      executable: process.execPath,
      mainScript: mockWorkerPath,
      projectRoot: capRoot,
      maxActiveWorkers: 1,
      maxOldSpaceMb: 256,
      shutdownGraceMs: 1000,
    })
    const server = new ControlPlaneServer({
      config: {
        dataDir: capData,
        tenantsDataDir: capTenants,
        host: "127.0.0.1",
        port: 0,
        adminKey,
        autoReconcile: false,
        trustProxy: true,
        maxTenantsPerUser: 2,
        allowedOrigins: ["https://app.zyuubotz.test"],
      },
      tenantStore,
      userStore,
      processManager,
    })

    await server.start()
    const port = server.server.address().port
    const baseUrl = `http://127.0.0.1:${port}`

    try {
      const regA = await fetch(`${baseUrl}/api/customer/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Forwarded-For": "203.0.113.10" },
        body: JSON.stringify({ username: "vps_cust_a", email: "vpsa@test.local", password: "Password123!" }),
      })
      assert.equal(regA.status, 201)
      const dataA = await regA.json()

      const regB = await fetch(`${baseUrl}/api/customer/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Forwarded-For": "203.0.113.20" },
        body: JSON.stringify({ username: "vps_cust_b", email: "vpsb@test.local", password: "Password123!" }),
      })
      assert.equal(regB.status, 201)
      const dataB = await regB.json()

      const createSecond = await fetch(`${baseUrl}/api/customer/tenants`, {
        method: "POST",
        headers: { Authorization: `Bearer ${dataA.token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Second Bot" }),
      })
      assert.equal(createSecond.status, 201)

      const createThird = await fetch(`${baseUrl}/api/customer/tenants`, {
        method: "POST",
        headers: { Authorization: `Bearer ${dataA.token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Third Bot" }),
      })
      assert.equal(createThird.status, 403)
      assert.equal((await createThird.json()).code, "TENANT_LIMIT_REACHED")

      const stopBeforeStart = await fetch(`${baseUrl}/api/customer/tenants/${dataA.tenant.id}/stop`, {
        method: "POST",
        headers: { Authorization: `Bearer ${dataA.token}` },
      })
      assert.equal(stopBeforeStart.status, 400)

      const startA = await fetch(`${baseUrl}/api/customer/tenants/${dataA.tenant.id}/start`, {
        method: "POST",
        headers: { Authorization: `Bearer ${dataA.token}` },
      })
      assert.equal(startA.status, 200)

      const dupStartA = await fetch(`${baseUrl}/api/customer/tenants/${dataA.tenant.id}/start`, {
        method: "POST",
        headers: { Authorization: `Bearer ${dataA.token}` },
      })
      assert.equal(dupStartA.status, 409)

      const badPhone = await fetch(`${baseUrl}/api/customer/tenants/${dataA.tenant.id}/pairing`, {
        method: "POST",
        headers: { Authorization: `Bearer ${dataA.token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ phoneNumber: "123" }),
      })
      assert.equal(badPhone.status, 400)

      const startBCapacity = await fetch(`${baseUrl}/api/customer/tenants/${dataB.tenant.id}/start`, {
        method: "POST",
        headers: { Authorization: `Bearer ${dataB.token}` },
      })
      assert.equal(startBCapacity.status, 503)
      assert.equal((await startBCapacity.json()).code, "WORKER_CAPACITY_REACHED")

      const crossReauth = await fetch(`${baseUrl}/api/customer/tenants/${dataA.tenant.id}/reauth`, {
        method: "POST",
        headers: { Authorization: `Bearer ${dataB.token}` },
      })
      assert.equal(crossReauth.status, 403)

      const crossSse = await fetch(`${baseUrl}/api/customer/tenants/${dataA.tenant.id}/pairing/stream`, {
        headers: { Authorization: `Bearer ${dataB.token}` },
      })
      assert.equal(crossSse.status, 403)

      const badOriginSse = await fetch(`${baseUrl}/api/customer/tenants/${dataA.tenant.id}/pairing/stream`, {
        headers: {
          Authorization: `Bearer ${dataA.token}`,
          Origin: "https://evil.example.com",
        },
      })
      assert.equal(badOriginSse.status, 403)

      for (let i = 0; i < 8; i++) {
        await fetch(`${baseUrl}/api/customer/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Forwarded-For": "198.51.100.55" },
          body: JSON.stringify({ usernameOrEmail: "vps_cust_a", password: "wrong" }),
        })
      }
      const blockedAttacker = await fetch(`${baseUrl}/api/customer/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Forwarded-For": "198.51.100.55" },
        body: JSON.stringify({ usernameOrEmail: "vps_cust_a", password: "Password123!" }),
      })
      assert.equal(blockedAttacker.status, 429)

      const unaffectedUser = await fetch(`${baseUrl}/api/customer/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Forwarded-For": "198.51.100.99" },
        body: JSON.stringify({ usernameOrEmail: "vps_cust_b", password: "Password123!" }),
      })
      assert.equal(unaffectedUser.status, 200)
    } finally {
      await server.stop()
      try {
        fs.rmSync(capRoot, { recursive: true, force: true })
      } catch {}
    }
  })
})
