import test from "node:test"
import assert from "node:assert/strict"
import path from "node:path"
import fs from "node:fs"
import os from "node:os"
import {
  validateSafePath,
  validateTenantId,
  isPlatformAdmin,
  isPlatformOwner,
  isTenantAdmin,
  isHostExecEnabled,
  BACKUP_EXCLUDE_PATTERNS,
} from "../lib/security.js"

test("validateTenantId", async (t) => {
  await t.test("allows valid alphanumeric IDs, hyphens, and underscores", () => {
    assert.equal(validateTenantId("tenant123"), "tenant123")
    assert.equal(validateTenantId("client-abc_01"), "client-abc_01")
    assert.equal(validateTenantId("TENANT_PROD"), "TENANT_PROD")
  })

  await t.test("rejects invalid, empty, or traversal IDs", () => {
    assert.throws(() => validateTenantId(""), /non-empty string/i)
    assert.throws(() => validateTenantId("   "), /non-empty string/i)
    assert.throws(() => validateTenantId("../sneaky"), /Invalid Tenant ID/i)
    assert.throws(() => validateTenantId("tenant/child"), /Invalid Tenant ID/i)
    assert.throws(() => validateTenantId("tenant\\child"), /Invalid Tenant ID/i)
    assert.throws(() => validateTenantId("tenant$name"), /Invalid Tenant ID/i)
    assert.throws(() => validateTenantId("a".repeat(65)), /Invalid Tenant ID/i)
  })
})

test("validateSafePath", async (t) => {
  const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), "zyuu-sec-test-"))
  const subDir = path.join(tmpBase, "plugins")
  fs.mkdirSync(subDir, { recursive: true })
  const normalFile = path.join(subDir, "test.js")
  fs.writeFileSync(normalFile, "// test code")

  t.after(() => {
    fs.rmSync(tmpBase, { recursive: true, force: true })
  })

  await t.test("resolves normal file within boundary", () => {
    const resolved = validateSafePath(tmpBase, "plugins/test.js")
    assert.equal(path.resolve(resolved), path.resolve(normalFile))
  })

  await t.test("blocks directory traversal attempts", () => {
    assert.throws(() => {
      validateSafePath(subDir, "../outside.js")
    }, /Path traversal escape attempt detected/i)

    assert.throws(() => {
      validateSafePath(subDir, "../../etc/passwd")
    }, /Path traversal escape attempt detected/i)
  })

  await t.test("blocks null bytes in paths", () => {
    assert.throws(() => {
      validateSafePath(tmpBase, "plugins/test.js\0.txt")
    }, /forbidden null byte/i)
  })
})

test("Authorization role segregation", async (t) => {
  const fakeConfig = {
    owner: [
      ["628111111111", "Platform Developer", true],
      ["628222222222", "Platform Owner", false],
    ],
  }

  await t.test("isPlatformAdmin identifies platform developers only", () => {
    assert.equal(isPlatformAdmin("628111111111@s.whatsapp.net", fakeConfig), true)
    assert.equal(isPlatformAdmin("628222222222@s.whatsapp.net", fakeConfig), false)
    assert.equal(isPlatformAdmin("628999999999@s.whatsapp.net", fakeConfig), false)
  })

  await t.test("isPlatformOwner identifies platform owners only", () => {
    assert.equal(isPlatformOwner("628111111111@s.whatsapp.net", fakeConfig), true)
    assert.equal(isPlatformOwner("628222222222@s.whatsapp.net", fakeConfig), true)
    assert.equal(isPlatformOwner("628999999999@s.whatsapp.net", fakeConfig), false)
  })

  await t.test("isTenantAdmin allows bot self-sender (m.fromMe) or platform owner", () => {
    assert.equal(isTenantAdmin("628999999999@s.whatsapp.net", { fromMe: true }, fakeConfig), true)
    assert.equal(isTenantAdmin("628222222222@s.whatsapp.net", { fromMe: false }, fakeConfig), true)
    assert.equal(isTenantAdmin("628333333333@s.whatsapp.net", { fromMe: false }, fakeConfig), false)
  })
})

test("isHostExecEnabled flag check", async (t) => {
  const orig = process.env.ENABLE_HOST_EXEC
  t.after(() => {
    if (orig !== undefined) {
      process.env.ENABLE_HOST_EXEC = orig
    } else {
      delete process.env.ENABLE_HOST_EXEC
    }
  })

  delete process.env.ENABLE_HOST_EXEC
  assert.equal(isHostExecEnabled(), false)

  process.env.ENABLE_HOST_EXEC = "false"
  assert.equal(isHostExecEnabled(), false)

  process.env.ENABLE_HOST_EXEC = "true"
  assert.equal(isHostExecEnabled(), true)
})

test("BACKUP_EXCLUDE_PATTERNS contains critical secrets and state", () => {
  assert.ok(BACKUP_EXCLUDE_PATTERNS.includes("**/.env*"))
  assert.ok(BACKUP_EXCLUDE_PATTERNS.includes("**/config.js"))
  assert.ok(BACKUP_EXCLUDE_PATTERNS.includes("**/sessions/**"))
  assert.ok(BACKUP_EXCLUDE_PATTERNS.includes("**/data/**"))
  assert.ok(BACKUP_EXCLUDE_PATTERNS.includes("**/database.json*"))
})

test("Tenant data directory isolation resolution", async (t) => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "zyuu-tenant-test-"))
  t.after(() => {
    fs.rmSync(tmpRoot, { recursive: true, force: true })
  })

  await t.test("safely generates tenant data directories", () => {
    const validTenant = validateTenantId("tenant_omega_99")
    const tenantDir = path.join(tmpRoot, "data", "tenants", validTenant)
    const sessionDir = path.join(tenantDir, "sessions")
    const dbPath = path.join(tenantDir, "database.json")

    fs.mkdirSync(sessionDir, { recursive: true })
    fs.writeFileSync(dbPath, JSON.stringify({ users: {} }))

    assert.ok(fs.existsSync(sessionDir))
    assert.ok(fs.existsSync(dbPath))

    // Verify paths are strictly inside tmpRoot
    const safeSession = validateSafePath(tmpRoot, path.relative(tmpRoot, sessionDir))
    const safeDb = validateSafePath(tmpRoot, path.relative(tmpRoot, dbPath))
    assert.ok(safeSession.includes("tenant_omega_99"))
    assert.ok(safeDb.includes("tenant_omega_99"))
  })
})
