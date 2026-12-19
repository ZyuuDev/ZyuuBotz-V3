import { spawn } from "node:child_process"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { validateTenantId } from "../lib/security.js"
import { renderQrToSvg } from "./qr-generator.js"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const defaultProjectRoot = path.resolve(__dirname, "..")
const defaultProductionScript = path.join(defaultProjectRoot, "main.js")
const defaultMockScript = path.join(defaultProjectRoot, "test", "fixtures", "mock-worker.js")
const workerEnvironmentKeys = ["PATH", "SystemRoot", "WINDIR", "PATHEXT", "LANG", "LC_ALL", "TIMEZONE", "TZ"]

export class WorkerAlreadyRunningError extends Error {
  constructor(tenantId) {
    super(`Worker for tenant '${tenantId}' is already running.`)
    this.name = "WorkerAlreadyRunningError"
    this.statusCode = 409
  }
}

export class WorkerNotRunningError extends Error {
  constructor(tenantId) {
    super(`Worker for tenant '${tenantId}' is not currently running.`)
    this.name = "WorkerNotRunningError"
    this.statusCode = 400
  }
}

export class WorkerOperationInProgressError extends Error {
  constructor(tenantId, operation) {
    super(`An operation (${operation}) is already in progress for tenant '${tenantId}'.`)
    this.name = "WorkerOperationInProgressError"
    this.statusCode = 409
  }
}

/**
 * In-memory circular buffer for worker logs with sensitive credential redaction.
 */
class LogRingBuffer {
  constructor(maxLines = 100, maxLineLength = 1000) {
    this.maxLines = maxLines
    this.maxLineLength = maxLineLength
    this.lines = []
  }

  /**
   * Sanitizes text to remove tokens, API keys, or raw authentication blobs.
   * @param {string} text
   * @returns {string}
   */
  static sanitize(text) {
    if (!text || typeof text !== "string") return ""
    return text
      .replace(/(?:api[-_]?key|admin[-_]?key|token|secret|password|auth[-_]?key)\s*[:=]\s*['"]?[a-zA-Z0-9_\-\.]{8,}['"]?/gi, "[REDACTED_CREDENTIAL]")
      .replace(/["']?client-token["']?\s*:\s*["'][^"']+["']/gi, '"client-token":"[REDACTED]"')
      .replace(/["']?encKey["']?\s*:\s*["'][^"']+["']/gi, '"encKey":"[REDACTED]"')
      .replace(/["']?macKey["']?\s*:\s*["'][^"']+["']/gi, '"macKey":"[REDACTED]"')
      .replace(/["']?adminKey["']?\s*:\s*["'][^"']+["']/gi, '"adminKey":"[REDACTED]"')
      .replace(/Bearer\s+[a-zA-Z0-9_\-\.]{10,}/gi, "Bearer [REDACTED]")
      .replace(/2@[a-zA-Z0-9+/=,._-]{20,}/g, "[REDACTED_QR]")
      .replace(/["']?qr["']?\s*:\s*["'][^"']+["']/gi, '"qr":"[REDACTED]"')
      .replace(/["']?pairingCode["']?\s*:\s*["'][^"']+["']/gi, '"pairingCode":"[REDACTED]"')
      .replace(/["']?code["']?\s*:\s*["'][a-zA-Z0-9]{4}-[a-zA-Z0-9]{4}["']/gi, '"code":"[REDACTED]"')
  }

  push(stream, rawText) {
    const timestamp = new Date().toISOString()
    const sanitized = LogRingBuffer.sanitize(rawText.toString("utf8"))
    const chunks = sanitized.split(/\r?\n/).filter((line) => line.trim().length > 0)

    for (const line of chunks) {
      const bounded = line.length > this.maxLineLength ? `${line.slice(0, this.maxLineLength)}...` : line
      this.lines.push(`[${timestamp}] [${stream.toUpperCase()}] ${bounded}`)
      if (this.lines.length > this.maxLines) {
        this.lines.shift()
      }
    }
  }

  getEntries(limit = 50) {
    const take = Math.min(Math.max(1, limit), this.maxLines)
    return this.lines.slice(-take)
  }
}

export class ProcessManager {
  /**
   * @param {object} options
   * @param {import("./tenant-store.js").TenantStore} options.tenantStore
   * @param {string} options.executable Node binary to invoke.
   * @param {string} options.mainScript Script path to execute.
   * @param {string} options.projectRoot Base workspace path.
   * @param {number} [options.maxCrashes=5] Maximum crashes before entering FAILED state.
   * @param {number} [options.crashWindowMs=60000] Window to count consecutive crashes.
   * @param {number} [options.backoffBaseMs=1000] Initial exponential restart delay.
   * @param {number} [options.backoffMaxMs=30000] Maximum exponential restart delay.
   * @param {number} [options.maxLogLines=100] Max log lines kept in memory.
   * @param {number} [options.shutdownGraceMs=5000] Grace period for SIGTERM before SIGKILL.
   */
  constructor(options = {}) {
    this.tenantStore = options.tenantStore
    this.executable = options.executable || process.execPath
    this.projectRoot = options.projectRoot || defaultProjectRoot
    this.productionScript = options.productionScript || defaultProductionScript
    this.mockScript = options.mockScript || defaultMockScript
    this.saasWorker = options.saasWorker === true && !options.useMockWorker

    const isTestMode = process.env.NODE_ENV === "test" || process.env.TEST_WORKER_OVERRIDE === "true"

    if (options.useMockWorker) {
      if (!isTestMode) {
        throw new Error("Security Violation: Mock worker override is strictly prohibited outside test mode (NODE_ENV=test or TEST_WORKER_OVERRIDE=true).")
      }
      this.mainScript = this.mockScript
    } else if (options.mainScript) {
      const resolvedTarget = path.resolve(options.mainScript)
      const resolvedProd = path.resolve(this.productionScript)
      const resolvedMock = path.resolve(this.mockScript)

      if (resolvedTarget !== resolvedProd) {
        if (!isTestMode) {
          throw new Error("Security Violation: Non-production worker script is strictly prohibited outside test mode (NODE_ENV=test or TEST_WORKER_OVERRIDE=true).")
        }
        if (resolvedTarget !== resolvedMock && !options.allowCustomScriptInTest) {
          throw new Error(`Security Violation: Unauthorized worker script '${options.mainScript}'. Only production script or mock worker is permitted.`)
        }
      }
      this.mainScript = resolvedTarget
    } else {
      this.mainScript = this.productionScript
    }

    this.maxCrashes = options.maxCrashes || 5
    this.crashWindowMs = options.crashWindowMs || 60000
    this.backoffBaseMs = options.backoffBaseMs || 1000
    this.backoffMaxMs = options.backoffMaxMs || 30000
    this.maxLogLines = options.maxLogLines || 100
    this.maxLogLineLength = options.maxLogLineLength || 1000
    this.maxOldSpaceMb = options.maxOldSpaceMb !== undefined ? options.maxOldSpaceMb : 384
    this.maxActiveWorkers = options.maxActiveWorkers !== undefined ? options.maxActiveWorkers : 20
    this.shutdownGraceMs = options.shutdownGraceMs || 5000

    /** @type {Map<string, object>} */
    this.workers = new Map()
    /** @type {Map<string, Set<import("node:http").ServerResponse>>} */
    this.pairingListeners = new Map()
    this.isShuttingDown = false
  }

  /**
   * Retrieves or initializes the in-memory worker descriptor for a tenant.
   * @private
   */
  _getOrCreateDescriptor(tenantId) {
    if (!this.workers.has(tenantId)) {
      this.workers.set(tenantId, {
        tenantId,
        process: null,
        pid: null,
        state: "STOPPED",
        inFlight: null,
        startedAt: null,
        crashTimestamps: [],
        backoffTimer: null,
        logs: new LogRingBuffer(this.maxLogLines, this.maxLogLineLength),
        lastExitCode: null,
        lastExitSignal: null,
        error: null,
        pairing: {
          status: "idle",
          qr: null,
          pairingCode: null,
          phoneNumber: null,
          updatedAt: null,
          expiresAt: null,
        },
      })
    }
    return this.workers.get(tenantId)
  }

  /**
   * Starts a tenant worker child process.
   *
   * @param {string} tenantId
   * @param {object} [extraOpts]
   * @param {string[]} [extraOpts.customArgs]
   * @returns {Promise<object>} Status descriptor.
   */
  async startWorker(tenantId, extraOpts = {}) {
    if (this.isShuttingDown) {
      throw new Error("Control plane is shutting down; cannot spawn new workers.")
    }

    const validId = validateTenantId(tenantId)
    const tenant = this.tenantStore.get(validId)
    if (!tenant) {
      throw new Error(`Tenant '${validId}' does not exist in store.`)
    }

    const desc = this._getOrCreateDescriptor(validId)

    if (desc.inFlight) {
      throw new WorkerOperationInProgressError(validId, desc.inFlight)
    }

    if (desc.state === "RUNNING" || desc.state === "STARTING") {
      throw new WorkerAlreadyRunningError(validId)
    }

    if (this.maxActiveWorkers > 0) {
      let activeCount = 0
      for (const [id, workerDesc] of this.workers.entries()) {
        if (id !== validId && (workerDesc.state === "RUNNING" || workerDesc.state === "STARTING" || workerDesc.state === "RESTARTING")) {
          activeCount += 1
        }
      }
      if (activeCount >= this.maxActiveWorkers) {
        const err = new Error("Batas kapasitas worker aktif server telah tercapai. Silakan coba lagi nanti.")
        err.statusCode = 503
        err.code = "WORKER_CAPACITY_REACHED"
        throw err
      }
    }

    if (this.saasWorker && !fs.existsSync(this.mainScript)) {
      throw new Error("Entrypoint bot SaaS tidak ditemukan. Periksa SAAS_BOT_ROOT.")
    }

    desc.inFlight = "starting"
    try {
      // Cancel any scheduled backoff restart if manually triggered
      if (desc.backoffTimer) {
        clearTimeout(desc.backoffTimer)
        desc.backoffTimer = null
      }

      // Mark intent as RUNNING in persistent store
      this.tenantStore.update(validId, {
        desiredState: "RUNNING",
        lastStartedAt: new Date().toISOString(),
      })

      return await this._spawnProcess(desc, tenant, extraOpts)
    } finally {
      desc.inFlight = null
    }
  }

  /**
   * Internal spawn routine. Controlled execution: no shell interpolation.
   * @private
   */
  async _spawnProcess(desc, tenant, extraOpts = {}) {
    desc.state = "STARTING"
    desc.error = null

    const sessionDir = path.resolve(tenant.sessionDir)
    const dbPath = path.resolve(tenant.dbPath)
    const cwd = this.saasWorker ? path.resolve(this.tenantStore.tenantsBaseDir, desc.tenantId) : this.projectRoot
    if (this.saasWorker && (sessionDir !== path.join(cwd, "sessions") || dbPath !== path.join(cwd, "database.json"))) {
      desc.state = "FAILED"
      throw new Error("Lokasi data worker tidak cocok dengan direktori tenant.")
    }

    const args = [
      ...(this.maxOldSpaceMb > 0 ? [`--max-old-space-size=${this.maxOldSpaceMb}`] : []),
      this.mainScript,
      `--tenant=${desc.tenantId}`,
      `--session-dir=${sessionDir}`,
      `--db-path=${dbPath}`,
      "--qr",
      ...(this.saasWorker ? [] : (extraOpts.customArgs || [])),
    ]

    desc.logs.push("system", `Starting worker for ${desc.tenantId}.`)

    const tenantTmpDir = path.join(cwd, "tmp")
    if (this.saasWorker && !fs.existsSync(tenantTmpDir)) {
      fs.mkdirSync(tenantTmpDir, { recursive: true, mode: 0o700 })
    }

    const inheritedEnv = this.saasWorker
      ? Object.fromEntries(workerEnvironmentKeys.filter(key => process.env[key] != null).map(key => [key, process.env[key]]))
      : process.env
    const workerEnv = {
      ...inheritedEnv,
      ...(this.saasWorker && {
        ZYUUBOTZ_SAAS_WORKER: "true",
        NODE_ENV: "production",
        TMPDIR: tenantTmpDir,
        TEMP: tenantTmpDir,
        TMP: tenantTmpDir,
      }),
      TENANT_ID: desc.tenantId,
      SESSION_DIR: sessionDir,
      DB_PATH: dbPath,
      ENABLE_HOST_EXEC: "false",
      PORT: "0",
    }

    return new Promise((resolve, reject) => {
      let isSettled = false

      try {
        const child = spawn(this.executable, args, {
          cwd,
          env: workerEnv,
          shell: false, // Explicitly false: prevent shell injection
          stdio: ["ignore", "pipe", "pipe", "ipc"],
        })

        desc.generation = (desc.generation || 0) + 1
        const spawnGen = desc.generation

        desc.process = child
        desc.pid = child.pid

        child.stdout.on("data", (chunk) => desc.logs.push("stdout", chunk))
        child.stderr.on("data", (chunk) => desc.logs.push("stderr", chunk))

        child.on("message", (msg) => {
          if (desc.process !== child || desc.generation !== spawnGen) return
          this._handleWorkerMessage(desc.tenantId, msg, spawnGen)
        })

        child.on("error", (err) => {
          desc.state = "FAILED"
          desc.error = err.message
          desc.logs.push("system", `Spawn error: ${err.message}`)
          if (!isSettled) {
            isSettled = true
            reject(err)
          }
        })

        child.once("spawn", () => {
          desc.state = "RUNNING"
          desc.startedAt = Date.now()
          if (!isSettled) {
            isSettled = true
            resolve(this.getWorkerStatus(desc.tenantId))
          }
        })

        child.on("exit", (code, signal) => {
          this._handleWorkerExit(desc, code, signal, extraOpts)
          if (!isSettled) {
            isSettled = true
            if (code !== 0 && code !== null) {
              reject(new Error(`Worker process exited immediately with code ${code}`))
            } else {
              resolve(this.getWorkerStatus(desc.tenantId))
            }
          }
        })
      } catch (err) {
        desc.state = "FAILED"
        desc.error = err.message
        desc.logs.push("system", `Failed to start process: ${err.message}`)
        if (!isSettled) {
          isSettled = true
          reject(err)
        }
      }
    })
  }

  /**
   * Handles child process termination, crash counting, and backoff scheduling.
   * @private
   */
  _handleWorkerExit(desc, code, signal, extraOpts) {
    const previousPid = desc.pid
    desc.process = null
    desc.pid = null
    desc.lastExitCode = code
    desc.lastExitSignal = signal
    desc.logs.push("system", `Worker exited with code ${code ?? "null"} / signal ${signal ?? "null"}`)

    desc.pairing = {
      status: "disconnected",
      qr: null,
      pairingCode: null,
      phoneNumber: null,
      updatedAt: Date.now(),
      expiresAt: null,
    }
    this._broadcastPairingState(desc.tenantId)

    if (this.isShuttingDown) {
      desc.state = "STOPPED"
      return
    }

    // Check tenant desired state in store
    const tenant = this.tenantStore.get(desc.tenantId)
    const desiredState = tenant?.desiredState || "STOPPED"

    if (desiredState === "STOPPED") {
      desc.state = "STOPPED"
      desc.crashTimestamps = []
      return
    }

    // Check for permanent fatal dependency errors in recent logs to prevent futile restart loops
    const recentLogs = desc.logs.getEntries(25)
    const fatalDependencyPattern = /(?:ERR_MODULE_NOT_FOUND|Cannot find package|MODULE_NOT_FOUND|Cannot find module)/i
    const isFatalDependencyError = recentLogs.some((line) => fatalDependencyPattern.test(line))

    if (isFatalDependencyError) {
      desc.state = "FAILED"
      desc.error = "Fatal dependency error (ERR_MODULE_NOT_FOUND): Missing required Node.js package. Automatic restart suspended."
      desc.logs.push("system", "[FATAL] Missing dependency detected in worker output (ERR_MODULE_NOT_FOUND). Automatic restart cancelled. Please install missing packages.")
      return
    }

    // Process crashed while desiredState is RUNNING: register crash
    const now = Date.now()

    // Stable run reset: if worker ran stably for >= crashWindowMs, reset old crash history
    if (desc.startedAt && now - desc.startedAt >= this.crashWindowMs) {
      desc.crashTimestamps = []
    }

    desc.crashTimestamps.push(now)
    // Filter out crashes older than crashWindowMs
    desc.crashTimestamps = desc.crashTimestamps.filter((t) => now - t <= this.crashWindowMs)

    if (desc.crashTimestamps.length >= this.maxCrashes) {
      desc.state = "FAILED"
      desc.error = `Crash threshold exceeded: ${desc.crashTimestamps.length} crashes within ${this.crashWindowMs / 1000}s. Automatic restart suspended.`
      desc.logs.push("system", desc.error)
      return
    }

    // Compute bounded exponential backoff
    const crashExponent = Math.max(0, desc.crashTimestamps.length - 1)
    const delayMs = Math.min(this.backoffBaseMs * Math.pow(2, crashExponent), this.backoffMaxMs)

    desc.state = "RESTARTING"
    desc.logs.push("system", `Restarting worker in ${delayMs}ms (crash #${desc.crashTimestamps.length}/${this.maxCrashes})...`)

    desc.backoffTimer = setTimeout(() => {
      desc.backoffTimer = null
      if (this.isShuttingDown) return
      const currentTenant = this.tenantStore.get(desc.tenantId)
      if (currentTenant && currentTenant.desiredState === "RUNNING") {
        this._spawnProcess(desc, currentTenant, extraOpts).catch(err => {
          desc.state = "FAILED"
          desc.error = `Restart spawn failure: ${err.message}`
        })
      }
    }, delayMs)
  }

  /**
   * Stops a running tenant worker cleanly.
   *
   * @param {string} tenantId
   * @returns {Promise<object>} Status descriptor.
   */
  async stopWorker(tenantId, options = {}) {
    const { preserveDesiredState = false } = options
    const validId = validateTenantId(tenantId)
    const desc = this.workers.get(validId)

    if (desc?.inFlight) {
      throw new WorkerOperationInProgressError(validId, desc.inFlight)
    }

    if (!desc || (desc.state === "STOPPED" && !desc.process && !desc.backoffTimer)) {
      throw new WorkerNotRunningError(validId)
    }

    desc.inFlight = "stopping"
    try {
      if (desc.backoffTimer) {
        clearTimeout(desc.backoffTimer)
        desc.backoffTimer = null
      }

      desc.crashTimestamps = []

      if (!preserveDesiredState) {
        this.tenantStore.update(validId, {
          desiredState: "STOPPED",
          lastStoppedAt: new Date().toISOString(),
        })
      }

      if (!desc.process) {
        desc.state = "STOPPED"
        desc.pairing = {
          status: "disconnected",
          qr: null,
          pairingCode: null,
          phoneNumber: null,
          updatedAt: Date.now(),
          expiresAt: null,
        }
        this._broadcastPairingState(validId)
        return this.getWorkerStatus(validId)
      }

      const child = desc.process
      desc.logs.push("system", "Sending SIGTERM to process...")

      return await new Promise((resolve) => {
        let isResolved = false
        let killTimer = null

        const finish = () => {
          if (!isResolved) {
            isResolved = true
            if (killTimer) {
              clearTimeout(killTimer)
              killTimer = null
            }
            desc.state = "STOPPED"
            desc.process = null
            desc.pid = null
            desc.pairing = {
              status: "disconnected",
              qr: null,
              pairingCode: null,
              phoneNumber: null,
              updatedAt: Date.now(),
              expiresAt: null,
            }
            this._broadcastPairingState(validId)
            resolve(this.getWorkerStatus(validId))
          }
        }

        // Escalation timer: force SIGKILL if still alive after grace period
        killTimer = setTimeout(() => {
          try {
            if (child && !child.killed) {
              desc.logs.push("system", "Process did not exit after grace period; sending SIGKILL.")
              child.kill("SIGKILL")
            }
          } catch {}
        }, this.shutdownGraceMs)

        child.once("exit", () => {
          finish()
        })

        try {
          if (this.saasWorker && child.connected) {
            child.send({ type: "shutdown", tenantId: validId }, (error) => {
              if (error && child.exitCode === null && child.signalCode === null) child.kill("SIGTERM")
            })
          } else {
            child.kill("SIGTERM")
          }
        } catch {
          finish()
        }
      })
    } finally {
      desc.inFlight = null
    }
  }

  /**
   * Inspects current status of a tenant worker.
   * @param {string} tenantId
   * @returns {object}
   */
  getWorkerStatus(tenantId) {
    const validId = validateTenantId(tenantId)
    const desc = this.workers.get(validId)
    const tenant = this.tenantStore.get(validId)

    return {
      tenantId: validId,
      name: tenant?.name || validId,
      plan: tenant?.plan || "standard",
      state: desc ? desc.state : "STOPPED",
      desiredState: tenant?.desiredState || "STOPPED",
      pid: desc?.pid || null,
      uptime: desc?.startedAt && desc.state === "RUNNING" ? Math.floor((Date.now() - desc.startedAt) / 1000) : 0,
      crashCount: desc?.crashTimestamps?.length || 0,
      lastExitCode: desc?.lastExitCode ?? null,
      lastExitSignal: desc?.lastExitSignal ?? null,
      error: desc?.error || null,
      pairingStatus: desc?.pairing?.status || "disconnected",
    }
  }

  /**
   * Retrieves sanitized recent log lines for a tenant.
   * @param {string} tenantId
   * @param {number} [limit=50]
   * @returns {string[]}
   */
  getWorkerLogs(tenantId, limit = 50) {
    const validId = validateTenantId(tenantId)
    const desc = this.workers.get(validId)
    return desc ? desc.logs.getEntries(limit) : []
  }

  /**
   * Returns current status summary across all known tenants.
   * @returns {Array<object>}
   */
  getAllStatuses() {
    const allTenants = this.tenantStore.getAll()
    return allTenants.map((t) => this.getWorkerStatus(t.id))
  }

  /**
   * Internal message dispatcher for child process IPC.
   * Validates schema, payload size, tenant association, generation ID, and bounds.
   * Never executes commands or interprets worker messages as instructions.
   * @private
   */
  _handleWorkerMessage(tenantId, msg, generation = null) {
    if (!msg || typeof msg !== "object") return

    // Bound message size (max 4KB) to prevent memory flooding
    try {
      const serialized = JSON.stringify(msg)
      if (serialized.length > 4096) return
    } catch {
      return
    }

    // Tenant association enforcement: prevent cross-tenant message spoofing
    if (msg.tenantId && msg.tenantId !== tenantId) {
      return
    }

    const desc = this.workers.get(tenantId)
    if (!desc) return

    // Discard stale messages from superseded worker instances
    if (generation !== null && desc.generation && desc.generation !== generation) {
      return
    }

    const now = Date.now()

    switch (msg.type) {
      case "qr": {
        const qr = msg.payload?.qr
        if (typeof qr !== "string" || qr.length < 1 || qr.length > 1024) return

        desc.pairing = {
          status: "qr_ready",
          qr,
          pairingCode: null,
          phoneNumber: null,
          error: null,
          errorCode: null,
          reason: null,
          statusCode: null,
          updatedAt: now,
          expiresAt: now + 60000, // 60-second validity window
        }
        this._broadcastPairingState(tenantId)
        break
      }
      case "pairing_code": {
        const code = msg.payload?.code
        if (typeof code !== "string" || !/^[a-zA-Z0-9-]{6,16}$/.test(code.trim())) return

        desc.pairing = {
          status: "pairing_code_ready",
          qr: null,
          pairingCode: code.trim(),
          phoneNumber: msg.payload?.phoneNumber || desc.pairing?.phoneNumber || null,
          error: null,
          errorCode: null,
          reason: null,
          statusCode: null,
          updatedAt: now,
          expiresAt: now + 120000, // 120-second validity window
        }
        this._broadcastPairingState(tenantId)
        break
      }
      case "error": {
        const message = msg.payload?.message || "Gagal memproses permintaan pairing."
        const code = msg.payload?.code || "WORKER_ERROR"
        desc.pairing = {
          status: "error",
          qr: null,
          pairingCode: null,
          phoneNumber: desc.pairing?.phoneNumber || null,
          error: message,
          errorCode: code,
          reason: null,
          statusCode: null,
          updatedAt: now,
          expiresAt: null,
        }
        this._broadcastPairingState(tenantId)
        break
      }
      case "status": {
        const conn = msg.payload?.connection
        if (conn === "open") {
          desc.pairing = {
            status: "connected",
            qr: null,
            pairingCode: null,
            phoneNumber: null,
            error: null,
            errorCode: null,
            reason: null,
            statusCode: null,
            updatedAt: now,
            expiresAt: null,
          }
          this._broadcastPairingState(tenantId)
        } else if (conn === "close") {
          const isLoggedOut = msg.payload?.reason === "logged_out" || msg.payload?.statusCode === 401
          desc.pairing = {
            status: isLoggedOut ? "reauth_required" : "disconnected",
            qr: null,
            pairingCode: null,
            phoneNumber: null,
            error: isLoggedOut
              ? "Sesi WhatsApp perlu dihubungkan ulang. Mulai proses login baru untuk melanjutkan."
              : (msg.payload?.message || "Koneksi WhatsApp terputus."),
            errorCode: isLoggedOut ? "LOGGED_OUT" : (msg.payload?.reason || "DISCONNECTED"),
            reason: msg.payload?.reason || null,
            statusCode: msg.payload?.statusCode || null,
            updatedAt: now,
            expiresAt: null,
          }
          this._broadcastPairingState(tenantId)
        } else if (conn === "connecting") {
          if (
            desc.pairing.status !== "connected" &&
            desc.pairing.status !== "pairing_code_ready" &&
            desc.pairing.status !== "waiting_for_scan"
          ) {
            desc.pairing.status = "connecting"
            desc.pairing.updatedAt = now
            this._broadcastPairingState(tenantId)
          }
        }
        break
      }
      default:
        // Ignore unrecognized message types
        break
    }
  }

  /**
   * Retrieves current in-memory pairing state for a tenant.
   * Lazily expires stale QR and pairing codes without writing to disk.
   * @param {string} tenantId
   * @returns {object}
   */
  getPairingState(tenantId) {
    const validId = validateTenantId(tenantId)
    const desc = this.workers.get(validId)
    const pairing = desc?.pairing || {
      status: "idle",
      qr: null,
      pairingCode: null,
      phoneNumber: null,
      error: null,
      errorCode: null,
      updatedAt: null,
      expiresAt: null,
    }

    const now = Date.now()
    const isExpired = Boolean(pairing.expiresAt && now > pairing.expiresAt)

    let effectiveStatus = pairing.status
    let effectiveQr = pairing.qr
    let effectiveCode = pairing.pairingCode

    if (isExpired && (pairing.status === "qr_ready" || pairing.status === "waiting_for_scan" || pairing.status === "pairing_code_ready")) {
      effectiveStatus = "expired"
      effectiveQr = null
      effectiveCode = null
      pairing.qr = null
      pairing.pairingCode = null
      pairing.status = "expired"
    }

    if (!desc || desc.state === "STOPPED" || desc.state === "FAILED") {
      if (effectiveStatus !== "reauth_required") {
        effectiveStatus = "disconnected"
      }
      effectiveQr = null
      effectiveCode = null
    }

    let effectiveQrSvg = null
    if (effectiveQr) {
      try {
        effectiveQrSvg = renderQrToSvg(effectiveQr)
      } catch {}
    }

    return {
      tenantId: validId,
      status: effectiveStatus,
      qr: effectiveQr,
      qrSvg: effectiveQrSvg,
      pairingCode: effectiveCode,
      phoneNumber: pairing.phoneNumber,
      error: pairing.error || null,
      errorCode: pairing.errorCode || null,
      reason: pairing.reason || null,
      statusCode: pairing.statusCode || null,
      connectionState: effectiveStatus === "connected" ? "open" : (desc?.state === "RUNNING" ? "connecting" : "close"),
      updatedAt: pairing.updatedAt ? new Date(pairing.updatedAt).toISOString() : null,
      expiresAt: pairing.expiresAt ? new Date(pairing.expiresAt).toISOString() : null,
      isExpired,
    }
  }

  /**
   * Directly sets or updates pairing state in memory.
   * Used for state transitions and testing.
   * @param {string} tenantId
   * @param {object} partial
   */
  setPairingState(tenantId, partial = {}) {
    const validId = validateTenantId(tenantId)
    const desc = this._getOrCreateDescriptor(validId)
    desc.pairing = {
      ...desc.pairing,
      ...partial,
      updatedAt: Date.now(),
    }
    this._broadcastPairingState(validId)
    return this.getPairingState(validId)
  }

  /**
   * Requests a pairing code from the running tenant worker over IPC.
   * Validates phone number format strictly and awaits response.
   * @param {string} tenantId
   * @param {string} phoneNumber
   * @param {object} [options]
   * @returns {Promise<object>} Resulting pairing state.
   */
  async requestPairingCode(tenantId, phoneNumber, options = {}) {
    const validId = validateTenantId(tenantId)
    const desc = this.workers.get(validId)

    if (!desc || desc.state !== "RUNNING" || !desc.process) {
      throw new WorkerNotRunningError(validId)
    }

    if (typeof desc.process.send !== "function") {
      throw new Error(`Worker for tenant '${validId}' does not have an active IPC channel.`)
    }

    const cleaned = String(phoneNumber || "").replace(/\D/g, "")
    if (!cleaned || cleaned.length < 7 || cleaned.length > 16) {
      const err = new Error("Format nomor WhatsApp tidak valid. Masukkan 7 hingga 16 digit angka (contoh: 628123456789).")
      err.statusCode = 400
      throw err
    }

    desc.pairing.status = "waiting_for_pairing_code"
    desc.pairing.phoneNumber = cleaned
    desc.pairing.pairingCode = null
    desc.pairing.error = null
    desc.pairing.errorCode = null
    desc.pairing.updatedAt = Date.now()
    desc.pairing.expiresAt = null
    this._broadcastPairingState(validId)

    desc.process.send({
      version: "1.0",
      type: "request_pairing_code",
      tenantId: validId,
      phoneNumber: cleaned,
      timestamp: Date.now(),
    })

    const timeoutMs = options.timeoutMs || 15000

    return new Promise((resolve) => {
      let isSettled = false

      const cleanup = () => {
        isSettled = true
        clearInterval(checkInterval)
        clearTimeout(timer)
      }

      const timer = setTimeout(() => {
        if (!isSettled) {
          cleanup()
          resolve(this.getPairingState(validId))
        }
      }, timeoutMs)

      const checkInterval = setInterval(() => {
        if (isSettled) return
        const current = this.getPairingState(validId)
        if (
          current.status === "pairing_code_ready" ||
          current.status === "connected" ||
          current.status === "error" ||
          current.status === "reauth_required" ||
          current.status === "logged_out"
        ) {
          cleanup()
          resolve(current)
        }
      }, 150)
    })
  }

  /**
   * Safely performs controlled re-authentication for a tenant whose session is invalid or rejected.
   * Stops existing worker, backs up session files with timestamp for recovery, cleans active session directory,
   * resets pairing state to idle, and restarts the worker fresh.
   * @param {string} tenantId
   * @returns {Promise<object>} Resulting status and pairing state.
   */
  async reauthTenant(tenantId) {
    const validId = validateTenantId(tenantId)
    const tenant = this.tenantStore.get(validId)
    if (!tenant) throw new Error(`Tenant '${validId}' not found.`)

    // Stop worker if currently running
    const desc = this.workers.get(validId)
    if (desc && desc.state !== "STOPPED" && desc.state !== "FAILED") {
      await this.stopWorker(validId)
    }

    const sessionDir = path.resolve(tenant.sessionDir)
    if (fs.existsSync(sessionDir)) {
      const files = fs.readdirSync(sessionDir)
      if (files.length > 0) {
        const backupDir = `${sessionDir}.backup-${Date.now()}`
        fs.mkdirSync(backupDir, { recursive: true, mode: 0o700 })
        for (const file of files) {
          const src = path.join(sessionDir, file)
          const dst = path.join(backupDir, file)
          try {
            if (fs.statSync(src).isFile()) {
              fs.copyFileSync(src, dst)
              fs.unlinkSync(src)
            }
          } catch {}
        }
      }
    } else {
      fs.mkdirSync(sessionDir, { recursive: true, mode: 0o700 })
    }

    // Reset pairing state
    const targetDesc = this._getOrCreateDescriptor(validId)
    targetDesc.pairing = {
      status: "idle",
      qr: null,
      pairingCode: null,
      phoneNumber: null,
      error: null,
      errorCode: null,
      reason: null,
      statusCode: null,
      updatedAt: Date.now(),
      expiresAt: null,
    }

    // Start worker fresh
    await this.startWorker(validId)
    return this.getPairingState(validId)
  }

  /**
   * Subscribes an HTTP response stream to tenant pairing events (SSE).
   * Enforces max concurrent listeners per tenant and sends heartbeats.
   * @param {string} tenantId
   * @param {import("node:http").ServerResponse} res
   * @param {import("node:http").IncomingMessage} req
   */
  subscribePairingEvents(tenantId, res, req, allowedOrigin = null) {
    const validId = validateTenantId(tenantId)
    if (req.headers.origin && !allowedOrigin) {
      res.writeHead(403, { "Content-Type": "application/json; charset=utf-8" })
      res.end(JSON.stringify({ error: "CORS origin not allowed." }))
      return
    }
    if (!this.pairingListeners.has(validId)) {
      this.pairingListeners.set(validId, new Set())
    }

    const listeners = this.pairingListeners.get(validId)
    if (listeners.size >= 5) {
      res.writeHead(429, { "Content-Type": "application/json; charset=utf-8" })
      res.end(JSON.stringify({ error: "Too many active pairing event streams for this tenant. Max is 5." }))
      return
    }

    const headers = {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "Connection": "keep-alive",
      "X-Accel-Buffering": "no",
    }
    if (allowedOrigin) {
      headers["Access-Control-Allow-Origin"] = allowedOrigin
      headers["Vary"] = "Origin"
    }
    res.writeHead(200, headers)

    const initial = this.getPairingState(validId)
    res.write(`data: ${JSON.stringify(initial)}\n\n`)

    listeners.add(res)

    const heartbeatTimer = setInterval(() => {
      try {
        res.write(": heartbeat\n\n")
      } catch {
        clearInterval(heartbeatTimer)
        listeners.delete(res)
      }
    }, 15000)

    req.on("close", () => {
      clearInterval(heartbeatTimer)
      listeners.delete(res)
    })
  }

  /**
   * Broadcasts updated pairing state to all active SSE listeners for a tenant.
   * @private
   */
  _broadcastPairingState(tenantId) {
    const listeners = this.pairingListeners.get(tenantId)
    if (!listeners || listeners.size === 0) return

    const state = this.getPairingState(tenantId)
    const payload = `data: ${JSON.stringify(state)}\n\n`

    for (const res of listeners) {
      try {
        res.write(payload)
      } catch {
        listeners.delete(res)
      }
    }
  }

  /**
   * Shuts down all active child processes gracefully.
   * Used on control plane termination (SIGINT, SIGTERM, beforeExit).
   * @returns {Promise<void>}
   */
  async shutdownAll() {
    this.isShuttingDown = true

    for (const [tenantId, listeners] of this.pairingListeners.entries()) {
      for (const res of listeners) {
        try {
          res.end()
        } catch {}
      }
    }
    this.pairingListeners.clear()

    const runningTenants = Array.from(this.workers.entries())
      .filter(([_, d]) => d.process || d.backoffTimer)
      .map(([id]) => id)

    await Promise.all(
      runningTenants.map((id) =>
        this.stopWorker(id, { preserveDesiredState: true }).catch((err) => {
          console.warn(`[ProcessManager] Error stopping worker '${id}' during shutdown: ${err.message}`)
        })
      )
    )
  }
}
