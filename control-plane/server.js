import http from "node:http"
import fs from "node:fs"
import path from "node:path"
import crypto from "node:crypto"
import { URL } from "node:url"
import { authenticateRequest, authenticateCustomerRequest, checkLoginRateLimit, resetLoginRateLimit } from "./auth.js"
import { UserStore } from "./user-store.js"
import { validateTenantId } from "../lib/security.js"

const forbiddenWorkerKeys = [
  "script",
  "mainScript",
  "productionScript",
  "mockScript",
  "command",
  "cmd",
  "exec",
  "executable",
  "useMockWorker",
  "mock",
  "customArgs",
  "args",
]

function hasForbiddenWorkerKeys(body) {
  if (!body || typeof body !== "object") return false
  return Object.keys(body).some((k) => forbiddenWorkerKeys.includes(k))
}

export class ControlPlaneServer {
  /**
   * @param {object} options
   * @param {import("./config.js").config} options.config
   * @param {import("./tenant-store.js").TenantStore} options.tenantStore
   * @param {import("./process-manager.js").ProcessManager} options.processManager
   * @param {import("./user-store.js").UserStore} [options.userStore]
   */
  constructor(options) {
    this.config = options.config
    this.tenantStore = options.tenantStore
    this.processManager = options.processManager
    this.userStore = options.userStore || new UserStore(options.config?.dataDir || path.join(process.cwd(), "data", "control-plane"))
    this.server = null
    this.dashboardHtml = null
  }

  /**
   * Reads the dashboard HTML from disk.
   * @private
   */
  _loadDashboardHtml() {
    if (!this.dashboardHtml) {
      const htmlPath = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "dashboard.html")
      if (fs.existsSync(htmlPath)) {
        this.dashboardHtml = fs.readFileSync(htmlPath, "utf8")
      } else {
        this.dashboardHtml = "<html><body><h3>ZyuuBotz Control Plane Dashboard</h3><p>dashboard.html not found.</p></body></html>"
      }
    }
    return this.dashboardHtml
  }

  /**
   * Evaluates if the request origin is allowed for cross-origin access.
   * @private
   */
  _getClientIp(req) {
    if (this.config?.trustProxy) {
      const forwarded = req.headers["x-forwarded-for"]
      if (typeof forwarded === "string" && forwarded.trim()) {
        return forwarded.split(",")[0].trim()
      }
      const realIp = req.headers["x-real-ip"]
      if (typeof realIp === "string" && realIp.trim()) {
        return realIp.trim()
      }
    }
    return req.socket?.remoteAddress || "127.0.0.1"
  }

  _getSystemFeatures() {
    const existing = global.features || {}
    const resolveFlag = (key, envKeys) => {
      if (typeof existing[key] === "boolean") return existing[key]
      if (!envKeys || envKeys.length === 0) return false
      return envKeys.every((envKey) => Boolean(process.env[envKey] && process.env[envKey].trim()))
    }
    const items = [
      { key: "gemini", name: "Gemini AI (Chatbot)", enabled: resolveFlag("gemini", ["GEMINI_APIKEY"]), hint: "Perlu GEMINI_APIKEY di .env untuk mengaktifkan AI Assistant." },
      { key: "nvidia", name: "NVIDIA AI", enabled: resolveFlag("nvidia", ["NVIDIA_APIKEY"]), hint: "Perlu NVIDIA_APIKEY di .env untuk model AI sekunder." },
      { key: "midtrans", name: "Midtrans Payment Gateway", enabled: resolveFlag("midtrans", ["MIDTRANS_SERVER_KEY", "MIDTRANS_CLIENT_KEY"]), hint: "Perlu MIDTRANS_SERVER_KEY & CLIENT_KEY untuk pembayaran otomatis." },
      { key: "digiflazz", name: "Digiflazz PPOB", enabled: resolveFlag("digiflazz", ["DIGIFLAZZ_USERNAME", "DIGIFLAZZ_APIKEY"]), hint: "Perlu DIGIFLAZZ_USERNAME & APIKEY untuk pulsa & topup game." },
      { key: "google", name: "Google Mailer", enabled: resolveFlag("google", ["GOOGLE_EMAIL", "GOOGLE_PASSWORD"]), hint: "Perlu GOOGLE_EMAIL & PASSWORD untuk verifikasi akun email." },
      { key: "telegram", name: "Telegram Auto Backup", enabled: resolveFlag("telegram", ["BOT_TELE_TOKEN", "TELE_CHAT_ID"]), hint: "Perlu BOT_TELE_TOKEN & TELE_CHAT_ID untuk auto backup berkala." },
      { key: "panelStore", name: "Panel Store API", enabled: resolveFlag("panelStore", []), hint: "Perlu konfigurasi API key Panel di config.js." },
    ]
    const activeCount = items.filter((item) => item.enabled).length
    const disabledCount = items.length - activeCount
    return {
      totalFeatures: items.length,
      activeCount,
      disabledCount,
      totalConfigured: activeCount,
      note: "Layanan tambahan bersifat opsional dan dikelola di sisi server. Fitur inti bot WhatsApp tetap berjalan penuh meski layanan tambahan belum diaktifkan.",
      items,
    }
  }

  _getCorsOrigin(req) {
    const origin = req.headers.origin
    if (!origin) return null

    const allowed = this.config.allowedOrigins || [
      "http://127.0.0.1:4000",
      "http://localhost:4000",
      "http://127.0.0.1:5173",
      "http://localhost:5173",
    ]

    try {
      const parsed = new URL(origin)
      if (
        allowed.includes(origin) ||
        parsed.hostname === "127.0.0.1" ||
        parsed.hostname === "localhost"
      ) {
        return origin
      }
    } catch {}

    return null
  }

  /**
   * Helper to send JSON responses with defensive security headers.
   * @private
   */
  _sendJson(res, statusCode, data, req = null, extraHeaders = {}) {
    const headers = {
      "Content-Type": "application/json; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy": "default-src 'self'; frame-ancestors 'none';",
      ...extraHeaders,
    }

    if (req) {
      const allowedOrigin = this._getCorsOrigin(req)
      if (allowedOrigin) {
        headers["Access-Control-Allow-Origin"] = allowedOrigin
        headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization, X-Admin-Key"
        headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, DELETE, OPTIONS"
        headers["Vary"] = "Origin"
      }
    }

    res.writeHead(statusCode, headers)
    res.end(JSON.stringify(data))
  }

  /**
   * Helper to parse request JSON body safely with size enforcement.
   * @private
   */
  async _readJsonBody(req, maxBytes = 1048576) {
    return new Promise((resolve, reject) => {
      let body = ""
      let receivedBytes = 0

      req.on("data", (chunk) => {
        receivedBytes += chunk.length
        if (receivedBytes > maxBytes) {
          const err = new Error("Payload too large: maximum allowed body size is 1MB.")
          err.statusCode = 413
          req.destroy()
          reject(err)
          return
        }
        body += chunk
      })

      req.on("end", () => {
        if (!body.trim()) {
          resolve({})
          return
        }
        try {
          resolve(JSON.parse(body))
        } catch {
          const err = new Error("Malformed JSON payload.")
          err.statusCode = 400
          reject(err)
        }
      })

      req.on("error", reject)
    })
  }

  /**
   * Request dispatch handler.
   */
  async handleRequest(req, res) {
    // Handle CORS preflight
    if (req.method === "OPTIONS") {
      const allowedOrigin = this._getCorsOrigin(req)
      if (allowedOrigin) {
        res.writeHead(204, {
          "Access-Control-Allow-Origin": allowedOrigin,
          "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Admin-Key",
          "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
          "Vary": "Origin",
        })
        res.end()
      } else {
        res.writeHead(403, { "Content-Type": "text/plain" })
        res.end("CORS origin not allowed.")
      }
      return
    }

    const host = req.headers.host || "127.0.0.1"
    const parsedUrl = new URL(req.url, `http://${host}`)
    const pathname = parsedUrl.pathname
    const method = req.method.toUpperCase()
    const clientIp = this._getClientIp(req)

    try {
      if (method === "GET" && (pathname === "/" || pathname === "/dashboard")) {
        const html = this._loadDashboardHtml()
        res.writeHead(200, {
          "Content-Type": "text/html; charset=utf-8",
          "X-Content-Type-Options": "nosniff",
          "X-Frame-Options": "DENY",
          "Referrer-Policy": "no-referrer",
        })
        res.end(html)
        return
      }

      if (method === "GET" && pathname === "/api/health") {
        const statuses = this.processManager.getAllStatuses()
        const activeCount = statuses.filter((s) => s.state === "RUNNING").length
        this._sendJson(res, 200, {
          status: "ok",
          uptime: Math.floor(process.uptime()),
          timestamp: new Date().toISOString(),
          totalTenants: statuses.length,
          activeWorkers: activeCount,
          version: "1.0.0-mvp",
        }, req)
        return
      }

      if (pathname.startsWith("/api/customer/")) {

      // POST /api/customer/register - Customer registration
      if (method === "POST" && pathname === "/api/customer/register") {
        const rateCheck = checkLoginRateLimit(clientIp, 10, 60000)
        if (!rateCheck.allowed) {
          this._sendJson(res, 429, {
            error: `Too many registration attempts. Please retry after ${rateCheck.retryAfter} seconds.`,
            code: "TOO_MANY_REQUESTS",
          }, req, { "Retry-After": String(rateCheck.retryAfter) })
          return
        }

        try {
          const body = await this._readJsonBody(req)
          if (!body.username || !body.email || !body.password) {
            this._sendJson(res, 400, {
              error: "Fields 'username', 'email', and 'password' are required.",
              code: "MISSING_FIELDS",
            }, req)
            return
          }

          const user = this.userStore.register({
            username: body.username,
            email: body.email,
            password: body.password,
            displayName: body.displayName || body.username,
          })

          // Auto-provision initial bot tenant for customer
          const safeUserPart = user.username.replace(/[^a-z0-9]/g, "").slice(0, 14) || "tenant"
          const randomSuffix = crypto.randomBytes(3).toString("hex")
          const tenantId = validateTenantId(`t_${safeUserPart}_${randomSuffix}`)

          const botName = typeof body.botName === "string" && body.botName.trim()
            ? body.botName.trim().slice(0, 100)
            : `${user.displayName}'s Bot`

          const tenantRecord = this.tenantStore.create({
            tenantId,
            name: botName,
            plan: "free-trial",
            ownerId: user.id,
          })

          this.userStore.addTenantToUser(user.id, tenantId)
          const session = this.userStore.createSession(user.id)
          resetLoginRateLimit(clientIp)

          this._sendJson(res, 201, {
            token: session.token,
            expiresAt: session.expiresAt,
            user: this.userStore.getUser(user.id),
            tenant: this._customerTenantStatus(tenantRecord),
          }, req)
          return
        } catch (regErr) {
          const status = regErr.statusCode || 400
          this._sendJson(res, status, {
            error: regErr.message,
            code: regErr.statusCode === 409 ? "CONFLICT" : "BAD_REQUEST",
          }, req)
          return
        }
      }

      // POST /api/customer/login - Customer authentication
      if (method === "POST" && pathname === "/api/customer/login") {
        const rateCheck = checkLoginRateLimit(clientIp, 8, 60000)
        if (!rateCheck.allowed) {
          this._sendJson(res, 429, {
            error: `Too many login attempts. Please retry after ${rateCheck.retryAfter} seconds.`,
            code: "TOO_MANY_REQUESTS",
          }, req, { "Retry-After": String(rateCheck.retryAfter) })
          return
        }

        try {
          const body = await this._readJsonBody(req)
          const usernameOrEmail = body.usernameOrEmail || body.username || body.email
          if (!usernameOrEmail || !body.password) {
            this._sendJson(res, 400, {
              error: "Please provide username/email and password.",
              code: "MISSING_CREDENTIALS",
            }, req)
            return
          }

          const user = this.userStore.authenticate(usernameOrEmail, body.password)
          if (!user) {
            this._sendJson(res, 401, {
              error: "Invalid username/email or password.",
              code: "INVALID_CREDENTIALS",
            }, req)
            return
          }

          resetLoginRateLimit(clientIp)
          const session = this.userStore.createSession(user.id)
          const tenants = this._getCustomerTenantsWithStatus(user.id)

          this._sendJson(res, 200, {
            token: session.token,
            expiresAt: session.expiresAt,
            user,
            tenants,
          }, req)
          return
        } catch (loginErr) {
          this._sendJson(res, 500, { error: loginErr.message }, req)
          return
        }
      }

      // Authenticate all remaining /api/customer/* endpoints
      const customerAuth = authenticateCustomerRequest(req, this.userStore)
      if (!customerAuth.authenticated) {
        this._sendJson(res, customerAuth.statusCode || 401, {
          error: customerAuth.error || "Customer authentication required.",
          code: customerAuth.statusCode === 400 ? "BAD_REQUEST" : "UNAUTHORIZED",
        }, req)
        return
      }

      const currentCustomer = customerAuth.user

      // POST /api/customer/logout
      if (method === "POST" && pathname === "/api/customer/logout") {
        this.userStore.deleteSession(customerAuth.session?.token)
        this._sendJson(res, 200, { message: "Logged out successfully." }, req)
        return
      }

      // GET /api/customer/me
      if (method === "GET" && pathname === "/api/customer/me") {
        const tenants = this._getCustomerTenantsWithStatus(currentCustomer.id)
        this._sendJson(res, 200, {
          user: currentCustomer,
          tenants,
        }, req)
        return
      }

      if (method === "GET" && pathname === "/api/customer/system-features") {
        this._sendJson(res, 200, this._getSystemFeatures(), req)
        return
      }

      // GET /api/customer/tenants
      if (method === "GET" && pathname === "/api/customer/tenants") {
        const tenants = this._getCustomerTenantsWithStatus(currentCustomer.id)
        this._sendJson(res, 200, tenants, req)
        return
      }

      // POST /api/customer/tenants - Provision new bot for customer
      if (method === "POST" && pathname === "/api/customer/tenants") {
        const body = await this._readJsonBody(req)
        if (hasForbiddenWorkerKeys(body)) {
          this._sendJson(res, 400, {
            error: "Worker command, script, executable, or mock overrides cannot be supplied through tenant API input.",
            code: "FORBIDDEN_PARAMETER",
          }, req)
          return
        }

        const maxTenants = this.config?.maxTenantsPerUser
        if (maxTenants > 0) {
          const ownedTenants = this._getCustomerTenantsWithStatus(currentCustomer.id)
          if (ownedTenants.length >= maxTenants) {
            this._sendJson(res, 403, {
              error: `Batas maksimal ${maxTenants} bot per akun telah tercapai.`,
              code: "TENANT_LIMIT_REACHED",
            }, req)
            return
          }
        }

        const safeUserPart = currentCustomer.username.replace(/[^a-z0-9]/g, "").slice(0, 14) || "tenant"
        const randomSuffix = crypto.randomBytes(3).toString("hex")
        const requestedId = typeof body.tenantId === "string" && body.tenantId.trim()
          ? body.tenantId.trim()
          : `t_${safeUserPart}_${randomSuffix}`

        let validTenantId
        try {
          validTenantId = validateTenantId(requestedId)
        } catch (valErr) {
          this._sendJson(res, 400, { error: valErr.message }, req)
          return
        }

        const botName = typeof body.name === "string" && body.name.trim()
          ? body.name.trim().slice(0, 100)
          : `${currentCustomer.displayName}'s Bot`

        try {
          const record = this.tenantStore.create({
            tenantId: validTenantId,
            name: botName,
            plan: body.plan || "standard",
            metadata: body.metadata,
            ownerId: currentCustomer.id,
          })
          this.userStore.addTenantToUser(currentCustomer.id, validTenantId)
          this._sendJson(res, 201, this._customerTenantStatus(record), req)
          return
        } catch (createErr) {
          const status = createErr.statusCode || 400
          this._sendJson(res, status, { error: createErr.message }, req)
          return
        }
      }

      // Customer single-tenant operations: /api/customer/tenants/:id[/action]
      const custTenantMatch = pathname.match(/^\/api\/customer\/tenants\/([^/]+)(?:\/(start|stop|reauth|logs|pairing(?:\/stream)?))?$/)
      if (custTenantMatch) {
        const rawTenantId = decodeURIComponent(custTenantMatch[1])
        const action = custTenantMatch[2]

        let tenantId
        try {
          tenantId = validateTenantId(rawTenantId)
        } catch (valErr) {
          this._sendJson(res, 400, { error: valErr.message }, req)
          return
        }

        // Ownership enforcement: verify customer owns this tenant
        const isOwner = this.userStore.userOwnsTenant(currentCustomer.id, tenantId, this.tenantStore)
        if (!isOwner) {
          this._sendJson(res, 403, {
            error: `Forbidden: You do not have permission to access tenant '${tenantId}'.`,
            code: "FORBIDDEN",
          }, req)
          return
        }

        const tenant = this.tenantStore.get(tenantId)
        if (!tenant) {
          this._sendJson(res, 404, { error: `Tenant '${tenantId}' does not exist.` }, req)
          return
        }

        if (method === "GET" && action === "pairing/stream") {
          this.processManager.subscribePairingEvents(tenantId, res, req, this._getCorsOrigin(req))
          return
        }

        // GET /api/customer/tenants/:id/pairing
        if (method === "GET" && action === "pairing") {
          const pairingState = this.processManager.getPairingState(tenantId)
          this._sendJson(res, 200, pairingState, req)
          return
        }

        // POST /api/customer/tenants/:id/pairing
        if (method === "POST" && action === "pairing") {
          const body = await this._readJsonBody(req).catch(() => ({}))
          if (hasForbiddenWorkerKeys(body)) {
            this._sendJson(res, 400, {
              error: "Worker command or executable parameters cannot be supplied via pairing API.",
              code: "FORBIDDEN_PARAMETER",
            }, req)
            return
          }

          if (!body.phoneNumber || typeof body.phoneNumber !== "string") {
            this._sendJson(res, 400, {
              error: "Field 'phoneNumber' is required to request a pairing code (e.g., '628123456789').",
              code: "MISSING_PHONE_NUMBER",
            }, req)
            return
          }

          const state = await this.processManager.requestPairingCode(tenantId, body.phoneNumber)
          this._sendJson(res, 200, state, req)
          return
        }

        // POST /api/customer/tenants/:id/start
        if (method === "POST" && action === "start") {
          const body = await this._readJsonBody(req).catch(() => ({}))
          if (hasForbiddenWorkerKeys(body)) {
            this._sendJson(res, 400, {
              error: "Worker command, script, executable, or mock overrides cannot be supplied through tenant API input.",
              code: "FORBIDDEN_PARAMETER",
            }, req)
            return
          }

          const status = await this.processManager.startWorker(tenantId)
          this._sendJson(res, 200, status, req)
          return
        }

        // POST /api/customer/tenants/:id/stop
        if (method === "POST" && action === "stop") {
          const status = await this.processManager.stopWorker(tenantId)
          this._sendJson(res, 200, status, req)
          return
        }

        // POST /api/customer/tenants/:id/reauth
        if (method === "POST" && action === "reauth") {
          try {
            const status = await this.processManager.reauthTenant(tenantId)
            this._sendJson(res, 200, { ok: true, pairing: status }, req)
          } catch (reauthErr) {
            const status = reauthErr.statusCode || 500
            this._sendJson(res, status, {
              error: reauthErr.message || "Failed to re-authenticate tenant worker.",
              code: "REAUTH_FAILED",
            }, req)
          }
          return
        }

        // GET /api/customer/tenants/:id/logs
        if (method === "GET" && action === "logs") {
          const limitParam = parseInt(parsedUrl.searchParams.get("limit") || "50", 10)
          const logs = this.processManager.getWorkerLogs(tenantId, limitParam)
          this._sendJson(res, 200, { tenantId, logs }, req)
          return
        }

        // GET /api/customer/tenants/:id
        if (method === "GET" && !action) {
          this._sendJson(res, 200, this._customerTenantStatus(tenant), req)
          return
        }
      }

      this._sendJson(res, 404, { error: `Customer route '${method} ${pathname}' not found.` }, req)
      return
    }

    if (pathname.startsWith("/api/")) {
      const isLoginAttempt = pathname === "/api/auth/verify"
      const auth = authenticateRequest(req, this.config.adminKey, {
        applyRateLimit: isLoginAttempt,
        clientIp,
      })
      if (!auth.authenticated) {
        const extraHeaders = auth.retryAfter ? { "Retry-After": String(auth.retryAfter) } : {}
        this._sendJson(res, auth.statusCode || 401, {
          error: auth.error || "Authentication required.",
          code: auth.statusCode === 429 ? "TOO_MANY_REQUESTS" : auth.statusCode === 403 ? "FORBIDDEN" : "UNAUTHORIZED",
        }, req, extraHeaders)
        return
      }
    }
      // POST /api/auth/verify - Verify admin token
      if (method === "POST" && pathname === "/api/auth/verify") {
        this._sendJson(res, 200, {
          authenticated: true,
          role: "platform-admin",
        }, req)
        return
      }

      // GET /api/tenants - List all tenants with live status
      if (method === "GET" && pathname === "/api/tenants") {
        const statuses = this.processManager.getAllStatuses()
        this._sendJson(res, 200, statuses, req)
        return
      }

      // POST /api/tenants - Register new tenant
      if (method === "POST" && pathname === "/api/tenants") {
        const body = await this._readJsonBody(req)
        if (!body.tenantId || typeof body.tenantId !== "string") {
          this._sendJson(res, 400, { error: "Field 'tenantId' is required and must be a string." }, req)
          return
        }

        const forbiddenWorkerKeys = [
          "script",
          "mainScript",
          "productionScript",
          "mockScript",
          "command",
          "cmd",
          "exec",
          "executable",
          "useMockWorker",
          "mock",
          "customArgs",
          "args",
        ]
        if (Object.keys(body || {}).some((k) => forbiddenWorkerKeys.includes(k))) {
          this._sendJson(res, 400, {
            error: "Worker command, script, executable, or mock overrides cannot be supplied through tenant API input.",
            code: "FORBIDDEN_PARAMETER",
          }, req)
          return
        }

        try {
          validateTenantId(body.tenantId)
        } catch (valErr) {
          this._sendJson(res, 400, { error: valErr.message }, req)
          return
        }

        const record = this.tenantStore.create({
          tenantId: body.tenantId,
          name: body.name,
          plan: body.plan,
          metadata: body.metadata,
        })

        const status = this.processManager.getWorkerStatus(record.id)
        this._sendJson(res, 201, {
          ...record,
          ...status,
        }, req)
        return
      }

      // Single tenant route pattern: /api/tenants/:id[/action]
      const tenantMatch = pathname.match(/^\/api\/tenants\/([^/]+)(?:\/(start|stop|reauth|logs|pairing(?:\/stream)?))?$/)
      if (tenantMatch) {
        const rawTenantId = decodeURIComponent(tenantMatch[1])
        const action = tenantMatch[2]

        let tenantId
        try {
          tenantId = validateTenantId(rawTenantId)
        } catch (valErr) {
          this._sendJson(res, 400, { error: valErr.message }, req)
          return
        }

        const tenant = this.tenantStore.get(tenantId)
        if (!tenant) {
          this._sendJson(res, 404, { error: `Tenant '${tenantId}' does not exist.` }, req)
          return
        }

        if (method === "GET" && action === "pairing/stream") {
          this.processManager.subscribePairingEvents(tenantId, res, req, this._getCorsOrigin(req))
          return
        }

        // GET /api/tenants/:id/pairing - Current pairing status & credentials
        if (method === "GET" && action === "pairing") {
          const pairingState = this.processManager.getPairingState(tenantId)
          this._sendJson(res, 200, pairingState, req)
          return
        }

        // POST /api/tenants/:id/pairing - Request phone-number pairing code from worker
        if (method === "POST" && action === "pairing") {
          const body = await this._readJsonBody(req).catch(() => ({}))
          const forbiddenWorkerKeys = [
            "script",
            "mainScript",
            "productionScript",
            "mockScript",
            "command",
            "cmd",
            "exec",
            "executable",
            "useMockWorker",
            "mock",
            "customArgs",
            "args",
          ]
          if (Object.keys(body || {}).some((k) => forbiddenWorkerKeys.includes(k))) {
            this._sendJson(res, 400, {
              error: "Worker command or executable parameters cannot be supplied via pairing API.",
              code: "FORBIDDEN_PARAMETER",
            }, req)
            return
          }

          if (!body.phoneNumber || typeof body.phoneNumber !== "string") {
            this._sendJson(res, 400, {
              error: "Field 'phoneNumber' is required to request a pairing code (e.g., '628123456789').",
              code: "MISSING_PHONE_NUMBER",
            }, req)
            return
          }

          const state = await this.processManager.requestPairingCode(tenantId, body.phoneNumber)
          this._sendJson(res, 200, state, req)
          return
        }

        // POST /api/tenants/:id/start - Start worker
        if (method === "POST" && action === "start") {
          const body = await this._readJsonBody(req).catch(() => ({}))
          const forbiddenWorkerKeys = [
            "script",
            "mainScript",
            "productionScript",
            "mockScript",
            "command",
            "cmd",
            "exec",
            "executable",
            "useMockWorker",
            "mock",
            "customArgs",
            "args",
          ]
          if (Object.keys(body || {}).some((k) => forbiddenWorkerKeys.includes(k))) {
            this._sendJson(res, 400, {
              error: "Worker command, script, executable, or mock overrides cannot be supplied through tenant API input.",
              code: "FORBIDDEN_PARAMETER",
            }, req)
            return
          }

          const status = await this.processManager.startWorker(tenantId)
          this._sendJson(res, 200, status, req)
          return
        }

        // POST /api/tenants/:id/stop - Stop worker
        if (method === "POST" && action === "stop") {
          const status = await this.processManager.stopWorker(tenantId)
          this._sendJson(res, 200, status, req)
          return
        }

        // POST /api/tenants/:id/reauth - Re-authenticate worker cleanly
        if (method === "POST" && action === "reauth") {
          try {
            const status = await this.processManager.reauthTenant(tenantId)
            this._sendJson(res, 200, { ok: true, pairing: status }, req)
          } catch (reauthErr) {
            const status = reauthErr.statusCode || 500
            this._sendJson(res, status, {
              error: reauthErr.message || "Failed to re-authenticate tenant worker.",
              code: "REAUTH_FAILED",
            }, req)
          }
          return
        }

        // GET /api/tenants/:id/logs - Get sanitized logs
        if (method === "GET" && action === "logs") {
          const limitParam = parseInt(parsedUrl.searchParams.get("limit") || "50", 10)
          const logs = this.processManager.getWorkerLogs(tenantId, limitParam)
          this._sendJson(res, 200, { tenantId, logs }, req)
          return
        }

        // GET /api/tenants/:id - Get single tenant details
        if (method === "GET" && !action) {
          const status = this.processManager.getWorkerStatus(tenantId)
          this._sendJson(res, 200, {
            ...tenant,
            ...status,
          }, req)
          return
        }

        // DELETE /api/tenants/:id - Deregister tenant
        if (method === "DELETE" && !action) {
          try {
            await this.processManager.stopWorker(tenantId)
          } catch {}
          this.tenantStore.delete(tenantId)
          this._sendJson(res, 200, { message: `Tenant '${tenantId}' successfully removed.` }, req)
          return
        }
      }

      // Not Found
      this._sendJson(res, 404, { error: `Route '${method} ${pathname}' not found.` }, req)
    } catch (err) {
      const statusCode = err.statusCode || (err.name === "SyntaxError" ? 400 : 500)
      console.error(`[ControlPlane] Request error [${method} ${pathname}]:`, err.message)
      this._sendJson(res, statusCode, {
        error: err.message || "Internal server error occurred.",
        code: err.code || undefined,
        name: err.name || "Error",
      }, req)
    }
  }

  /**
   * Retrieves all tenants belonging to a customer along with their live worker status.
   * @param {string} userId
   * @returns {Array<object>}
   */
  _getCustomerTenantsWithStatus(userId) {
    const user = this.userStore.getUser(userId)
    if (!user) return []

    const byOwner = this.tenantStore.getByOwnerId(userId)
    const tenantMap = new Map()

    for (const t of byOwner) {
      tenantMap.set(t.id, t)
    }

    if (Array.isArray(user.tenantIds)) {
      for (const id of user.tenantIds) {
        if (!tenantMap.has(id)) {
          const t = this.tenantStore.get(id)
          if (t && this.userStore.userOwnsTenant(userId, id, this.tenantStore)) tenantMap.set(id, t)
        }
      }
    }

    return [...tenantMap.values()].map(tenant => this._customerTenantStatus(tenant))
  }

  _customerTenantStatus(tenant) {
    const { sessionDir, dbPath, ...details } = tenant
    return { ...details, ...this.processManager.getWorkerStatus(tenant.id) }
  }

  /**
   * Reconciles worker desired states on startup if autoReconcile is enabled.
   */
  async reconcileWorkers() {
    if (!this.config.autoReconcile) return
    console.info("[ControlPlane] Reconciling persistent worker desired states...")
    const tenants = this.tenantStore.getAll()
    for (const t of tenants) {
      if (t.desiredState === "RUNNING") {
        try {
          await this.processManager.startWorker(t.id)
          console.info(`[ControlPlane] Reconciled and started worker for tenant '${t.id}'`)
        } catch (err) {
          console.warn(`[ControlPlane] Failed to reconcile worker for tenant '${t.id}': ${err.message}`)
        }
      }
    }
  }

  /**
   * Starts listening on the configured host and port.
   * @returns {Promise<import("node:http").Server>}
   */
  async start() {
    await this.tenantStore.init()
    await this.userStore.init()

    return new Promise((resolve, reject) => {
      this.server = http.createServer((req, res) => this.handleRequest(req, res))

      this.server.on("error", (err) => {
        if (err.code === "EADDRINUSE") {
          console.error(`[ControlPlane] Fatal: Port ${this.config.port} is already in use.`)
        }
        reject(err)
      })

      this.server.listen(this.config.port, this.config.host, async () => {
        console.info(`[ControlPlane] HTTP server listening at http://${this.config.host}:${this.config.port}`)
        try {
          await this.reconcileWorkers()
          resolve(this.server)
        } catch (reconcileErr) {
          console.warn("[ControlPlane] Error during startup reconciliation:", reconcileErr.message)
          resolve(this.server)
        }
      })
    })
  }

  /**
   * Closes the server and terminates active workers.
   * @returns {Promise<void>}
   */
  async stop() {
    await this.processManager.shutdownAll()
    if (this.server) {
      await new Promise((resolve) => this.server.close(resolve))
      this.server = null
    }
  }
}
