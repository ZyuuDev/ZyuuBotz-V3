import assert from "node:assert/strict"
import { EventEmitter } from "node:events"
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import os from "node:os"
import path from "node:path"
import test from "node:test"
import { allowHostedPlugin, createHostedBot, prepareTenantWorkspace } from "../../script-zyuubotz/script/lib/saas-runtime.js"

test("hosted workers keep mutable data in separate tenant workspaces", (t) => {
  const root = mkdtempSync(path.join(os.tmpdir(), "zyuubotz-worker-test-"))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const bot = path.join(root, "bot")
  for (const folder of ["json", "media", "src"]) mkdirSync(path.join(bot, folder), { recursive: true })
  writeFileSync(path.join(bot, "json", "settings.json"), '{"version":1}')

  const prepare = (tenant) => {
    const dir = path.join(root, tenant)
    prepareTenantWorkspace(bot, tenant, dir, path.join(dir, "sessions"), path.join(dir, "database.json"))
    return path.join(dir, "json", "settings.json")
  }

  const first = prepare("first")
  const second = prepare("second")
  writeFileSync(first, '{"version":2}')
  assert.equal(readFileSync(prepare("first"), "utf8"), '{"version":2}')
  assert.equal(readFileSync(second, "utf8"), '{"version":1}')
  assert.throws(() => prepareTenantWorkspace(bot, "first", path.dirname(first), path.dirname(second), first))
  assert.equal(allowHostedPlugin("plugins/sticker/sticker-audio.js"), true)
  assert.equal(allowHostedPlugin("plugins\\group\\group-info.js"), true)
  assert.equal(allowHostedPlugin("plugins/moderator/private.js"), false)
})

test("hosted pairing publishes codes only to the worker's tenant", async () => {
  const events = []
  const worker = createHostedBot("first", (event) => events.push(event))
  const socket = {
    ev: new EventEmitter(),
    authState: { creds: { registered: false } },
    requestPairingCode: async (number) => {
      assert.equal(number, "628123456789")
      return "TEST1234"
    },
  }
  worker.attach(socket)
  socket.ev.emit("connection.update", { qr: "test-qr" })
  assert.equal(events.at(-1).type, "qr")
  await worker.requestPairing("+628123456789")
  assert.equal(events.at(-1).payload.code, "TEST1234")
  socket.ev.emit("connection.update", { qr: "rotated-qr" })
  assert.equal(events.at(-1).type, "pairing_code")

  worker.attach({ ev: new EventEmitter() })
  socket.ev.emit("connection.update", { connection: "open" })
  assert.equal(events.at(-1).type, "pairing_code")
  assert.ok(events.every(event => event.tenantId === "first"))
})

test("prepareTenantWorkspace initializes database and cleans orphaned unregistered creds", (t) => {
  const root = mkdtempSync(path.join(os.tmpdir(), "zyuubotz-creds-test-"))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const bot = path.join(root, "bot")
  for (const folder of ["json", "media", "src"]) mkdirSync(path.join(bot, folder), { recursive: true })

  const tenantDir = path.join(root, "tenant_a")
  const sessionDir = path.join(tenantDir, "sessions")
  const dbPath = path.join(tenantDir, "database.json")
  mkdirSync(sessionDir, { recursive: true })
  writeFileSync(
    path.join(sessionDir, "creds.json"),
    JSON.stringify({ me: { id: "628123456789@s.whatsapp.net" }, pairingCode: "ABCD1234", registered: false })
  )

  prepareTenantWorkspace(bot, "tenant_a", tenantDir, sessionDir, dbPath)

  const cleanedCreds = JSON.parse(readFileSync(path.join(sessionDir, "creds.json"), "utf8"))
  assert.equal(cleanedCreds.me, undefined)
  assert.equal(cleanedCreds.pairingCode, undefined)
  assert.equal(cleanedCreds.registered, false)

  const initialDb = JSON.parse(readFileSync(dbPath, "utf8"))
  assert.deepEqual(Object.keys(initialDb).sort(), ["bots", "chats", "settings", "stats", "users"])

  writeFileSync(
    path.join(sessionDir, "creds.json"),
    JSON.stringify({ me: { id: "628999888777@s.whatsapp.net" }, registered: true })
  )
  prepareTenantWorkspace(bot, "tenant_a", tenantDir, sessionDir, dbPath)

  const preservedCreds = JSON.parse(readFileSync(path.join(sessionDir, "creds.json"), "utf8"))
  assert.equal(preservedCreds.me.id, "628999888777@s.whatsapp.net")
  assert.equal(preservedCreds.registered, true)
})

test("hosted pairing maps WhatsApp rejection codes to actionable error messages", async () => {
  const events = []
  const worker = createHostedBot("second", (event) => events.push(event))
  const socket = {
    ev: new EventEmitter(),
    authState: { creds: { registered: false } },
    requestPairingCode: async () => {
      const err = new Error("bad-request")
      err.output = { statusCode: 400 }
      throw err
    },
  }
  worker.attach(socket)
  socket.ev.emit("connection.update", { qr: "initial-qr" })
  await worker.requestPairing("628123456789")

  const last = events.at(-1)
  assert.equal(last.type, "error")
  assert.equal(last.payload.code, "PAIRING_FAILED")
  assert.ok(last.payload.message.includes("menolak"))
})
