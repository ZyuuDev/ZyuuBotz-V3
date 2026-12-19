// Dedicated regression test for .menu and database path isolation
process.env.NODE_ENV = "test"
process.env.TIMEZONE = "Asia/Jakarta"

import test from "node:test"
import assert from "node:assert/strict"
import path from "node:path"
import fs from "node:fs"
import os from "node:os"
import { fileURLToPath } from "node:url"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const projectRoot = path.resolve(__dirname, "..")

test(".menu and Database Path Isolation Suite", async (t) => {
  // Save original globals
  const origDb = global.db
  const origDbPath = global.dbPath
  const origTenantId = global.tenantId
  const origConfig = global.config
  const origMultiplier = global.multiplier
  const origConn = global.conn

  // Setup minimal global configuration needed by plugins
  global.multiplier = 38
  global.config = {
    watermark: "ZyuuBotz WA",
    website: "https://zyuubotz.my.id",
    mongoDBV2: false,
    ...(global.config || {}),
  }

  // Import handler dynamically
  const menuModule = await import("../plugins/main/main-menu.js")
  const menuHandler = menuModule.default

  const getDbModule = await import("../plugins/moderator/mods-getdb.js")
  const getDbHandler = getDbModule.default

  t.after(() => {
    global.db = origDb
    global.dbPath = origDbPath
    global.tenantId = origTenantId
    global.config = origConfig
    global.multiplier = origMultiplier
    global.conn = origConn
  })

  // Test 1: Source code must not contain developer's hardcoded absolute paths
  await t.test("plugins/main/main-menu.js has no hardcoded developer paths", () => {
    const fileContent = fs.readFileSync(path.join(projectRoot, "plugins", "main", "main-menu.js"), "utf8")
    assert.equal(fileContent.includes("C:\\Users\\"), false, "Must not contain C:\\Users\\")
    assert.equal(fileContent.includes("/home/"), false, "Must not contain /home/")
    assert.equal(fileContent.includes("FAIRUZ"), false, "Must not contain developer username FAIRUZ")
  })

  // Test 2: .menu runs when tenant database is located in tenant-specific path
  await t.test(".menu runs without ENOENT when tenant database is in custom tenant path", async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "zyuu-menu-test-"))
    const tenantId = "tenant_test_menu_01"
    const tenantDbDir = path.join(tempDir, "data", "tenants", tenantId)
    fs.mkdirSync(tenantDbDir, { recursive: true })
    const tenantDbPath = path.join(tenantDbDir, "database.json")

    const sampleData = {
      users: {
        "628123456789@s.whatsapp.net": {
          name: "TestUser",
          command: 5,
          commandTotal: 5,
          level: 1,
          limit: 20,
          registered: true,
          exp: 100,
          role: "Bronze",
        },
      },
      chats: {},
      stats: {},
      settings: {},
      bots: {
        rating: [{ user: "628123456789@s.whatsapp.net", rate: 5 }],
      },
    }
    fs.writeFileSync(tenantDbPath, JSON.stringify(sampleData, null, 2))

    global.tenantId = tenantId
    global.dbPath = tenantDbPath
    global.db = {
      data: sampleData,
    }

    let sentTextList = null
    const mockConn = {
      user: { jid: "628999999999@s.whatsapp.net", name: "ZyuuBotz" },
      getName: async (jid) => "TestUser",
      loading: async () => {},
      getFile: async (input) => ({ data: Buffer.isBuffer(input) ? input : Buffer.alloc(0) }),
      textList: async (chat, caption, footer, buttons, quoted, contextInfo) => {
        sentTextList = { chat, caption, buttons }
      },
      adReply: async () => {},
    }
    global.conn = mockConn

    const mockM = {
      chat: "628123456789@s.whatsapp.net",
      name: "TestUser",
      reply: () => {},
    }

    // Execute .menu (which triggers 404 textList view)
    await menuHandler(mockM, {
      user: sampleData.users["628123456789@s.whatsapp.net"],
      senderKey: "628123456789@s.whatsapp.net",
      conn: mockConn,
      usedPrefix: ".",
      command: "menu",
      __dirname: path.join(projectRoot, "plugins", "main"),
      isOwner: false,
      isMods: false,
      isPrems: false,
      args: [],
    })

    assert.ok(sentTextList, "textList should have been called")
    assert.ok(sentTextList.caption.includes("Local ("), "Menu caption should display database info")
    assert.ok(!sentTextList.caption.includes("NaN"), "Menu caption must not contain NaN")

    // Cleanup temp dir
    fs.rmSync(tempDir, { recursive: true, force: true })
  })

  // Test 3: .menu succeeds when database file is not yet flushed to disk (in-memory)
  await t.test(".menu succeeds without ENOENT when database file does not exist on disk yet", async () => {
    const nonExistentDbPath = path.join(os.tmpdir(), "non_existent_folder_xyz", "database.json")
    global.tenantId = "tenant_fresh"
    global.dbPath = nonExistentDbPath
    global.db = {
      data: {
        users: {},
        chats: {},
        stats: {},
        settings: {},
        bots: {},
      },
    }

    let sentTextList = null
    const mockConn = {
      user: { jid: "628999999999@s.whatsapp.net", name: "FreshUser" },
      getName: async (jid) => "FreshUser",
      loading: async () => {},
      getFile: async (input) => ({ data: Buffer.isBuffer(input) ? input : Buffer.alloc(0) }),
      textList: async (chat, caption, footer, buttons, quoted, contextInfo) => {
        sentTextList = { chat, caption }
      },
      adReply: async () => {},
    }
    global.conn = mockConn

    const mockM = {
      chat: "628000000000@s.whatsapp.net",
      name: "FreshUser",
      reply: () => {},
    }

    await menuHandler(mockM, {
      user: { level: 0, limit: 10, exp: 0, role: "Newbie" },
      senderKey: "628000000000@s.whatsapp.net",
      conn: mockConn,
      usedPrefix: ".",
      command: "menu",
      __dirname: path.join(projectRoot, "plugins", "main"),
      isOwner: false,
      isMods: false,
      isPrems: false,
      args: [],
    })

    assert.ok(sentTextList, "textList should have been called without throwing ENOENT")
    assert.ok(sentTextList.caption.includes("Local ( 0.00 MB )"), "Calculates in-memory size accurately")
  })

  // Test 4: .menu with specific category arguments (e.g. .menu all, .menu main)
  await t.test(".menu all generates full menu list with adReply without ENOENT", async () => {
    let sentAdReply = null
    const mockConn = {
      user: { jid: "628999999999@s.whatsapp.net", name: "ZyuuBotz" },
      getName: async () => "UserAll",
      loading: async () => {},
      textList: async () => {},
      adReply: async (chat, text, title, body, thumb, url, quoted) => {
        sentAdReply = { chat, text, title }
      },
    }
    global.conn = mockConn

    const mockM = {
      chat: "628111111111@s.whatsapp.net",
      name: "UserAll",
      reply: () => {},
    }

    await menuHandler(mockM, {
      user: { level: 5, limit: 50, exp: 1200, role: "Silver" },
      senderKey: "628111111111@s.whatsapp.net",
      conn: mockConn,
      usedPrefix: ".",
      command: "menu",
      __dirname: path.join(projectRoot, "plugins", "main"),
      isOwner: false,
      isMods: false,
      isPrems: false,
      args: ["all"],
    })

    assert.ok(sentAdReply, "adReply should have been called for .menu all")
    assert.ok(sentAdReply.text.includes("INFO USER"), "Includes INFO USER header")
  })

  // Test 5: Multi-tenant database isolation
  await t.test("Multi-tenant database resolution accesses tenant-specific database", async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "zyuu-multitenant-menu-"))
    const tenantA = "tenant_alpha"
    const tenantB = "tenant_beta"

    const dirA = path.join(tempDir, "data", "tenants", tenantA)
    const dirB = path.join(tempDir, "data", "tenants", tenantB)
    fs.mkdirSync(dirA, { recursive: true })
    fs.mkdirSync(dirB, { recursive: true })

    const dbA = path.join(dirA, "database.json")
    const dbB = path.join(dirB, "database.json")

    // Tenant A database: 100 bytes padding
    fs.writeFileSync(dbA, JSON.stringify({ users: {}, padding: "a".repeat(1000000) })) // ~1MB
    // Tenant B database: minimal
    fs.writeFileSync(dbB, JSON.stringify({ users: {} })) // small

    // Verify Tenant A size in menu
    global.tenantId = tenantA
    global.dbPath = dbA
    global.db = { data: { users: {}, bots: {} } }

    let captionA = null
    const mockConn = {
      user: { jid: "628999999999@s.whatsapp.net", name: "BotA" },
      getName: async () => "UserA",
      loading: async () => {},
      getFile: async (input) => ({ data: Buffer.isBuffer(input) ? input : Buffer.alloc(0) }),
      textList: async (chat, caption) => { captionA = caption },
      adReply: async () => {},
    }
    global.conn = mockConn

    await menuHandler({ chat: "123", name: "UserA" }, {
      user: { level: 1, limit: 10, exp: 0 },
      senderKey: "123@s.whatsapp.net",
      conn: mockConn,
      usedPrefix: ".",
      command: "menu",
      __dirname: path.join(projectRoot, "plugins", "main"),
      isOwner: false,
      isMods: false,
      isPrems: false,
      args: [],
    })

    assert.ok(captionA.includes("Local ( 0.95 MB )") || captionA.includes("Local ( 0.96 MB )"), `Tenant A size should reflect ~0.95MB: ${captionA}`)

    // Cleanup temp dir
    fs.rmSync(tempDir, { recursive: true, force: true })
  })

  // Test 6: mods-getdb respects tenant database path
  await t.test("mods-getdb sends correct tenant database without ENOENT", async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "zyuu-getdb-test-"))
    const tenantDbPath = path.join(tempDir, "database.json")
    fs.writeFileSync(tenantDbPath, JSON.stringify({ tenantKey: "tenant_secret_value" }))

    global.dbPath = tenantDbPath
    global.tenantId = "tenant_custom"

    let sentDoc = null
    const mockConn = {
      sendMessage: async (chat, msg) => {
        sentDoc = msg
      },
    }

    const mockM = {
      chat: "628999@s.whatsapp.net",
      reply: () => {},
    }

    await getDbHandler(mockM, { conn: mockConn, text: "" })

    assert.ok(sentDoc, "Document message should be sent")
    assert.equal(sentDoc.fileName, "database.json")
    const content = sentDoc.document.toString("utf8")
    assert.ok(content.includes("tenant_secret_value"), "Contains the tenant database content")

    fs.rmSync(tempDir, { recursive: true, force: true })
  })
})
