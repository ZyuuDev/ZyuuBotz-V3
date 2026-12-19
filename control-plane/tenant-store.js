import fs from "node:fs"
import path from "node:path"
import crypto from "node:crypto"
import { validateTenantId } from "../lib/security.js"

export class TenantAlreadyExistsError extends Error {
  constructor(tenantId) {
    super(`Tenant with ID '${tenantId}' already exists.`)
    this.name = "TenantAlreadyExistsError"
    this.statusCode = 409
  }
}

export class TenantNotFoundError extends Error {
  constructor(tenantId) {
    super(`Tenant with ID '${tenantId}' was not found.`)
    this.name = "TenantNotFoundError"
    this.statusCode = 404
  }
}

export class TenantStore {
  /**
   * @param {string} dataDir Directory where tenants.json is stored.
   * @param {string} tenantsBaseDir Base directory for tenant session/db data.
   */
  constructor(dataDir, tenantsBaseDir) {
    this.dataDir = dataDir
    this.tenantsBaseDir = tenantsBaseDir
    this.storeFilePath = path.join(dataDir, "tenants.json")
    this.tenants = new Map()
    this.isInitialized = false
  }

  /**
   * Initializes the tenant store from disk.
   */
  async init() {
    if (this.isInitialized) return
    if (!fs.existsSync(this.dataDir)) {
      fs.mkdirSync(this.dataDir, { recursive: true })
    }
    if (!fs.existsSync(this.tenantsBaseDir)) {
      fs.mkdirSync(this.tenantsBaseDir, { recursive: true })
    }

    if (fs.existsSync(this.storeFilePath)) {
      try {
        const raw = fs.readFileSync(this.storeFilePath, "utf8")
        const parsed = JSON.parse(raw)
        if (parsed && typeof parsed.tenants === "object") {
          for (const [id, record] of Object.entries(parsed.tenants)) {
            try {
              const validatedId = validateTenantId(id)
              this.tenants.set(validatedId, {
                ...record,
                id: validatedId,
              })
            } catch (err) {
              console.warn(`[TenantStore] Skipping invalid tenant record '${id}': ${err.message}`)
            }
          }
        }
      } catch (err) {
        console.error(`[TenantStore] Malformed store file at ${this.storeFilePath}: ${err.message}`)
        const backupPath = `${this.storeFilePath}.corrupt.${Date.now()}`
        try {
          fs.renameSync(this.storeFilePath, backupPath)
          console.warn(`[TenantStore] Corrupted store moved to ${backupPath}`)
        } catch (renameErr) {
          console.error(`[TenantStore] Failed to backup corrupted store: ${renameErr.message}`)
        }
      }
    }

    this.isInitialized = true
  }

  /**
   * Flushes current tenants map to disk atomically using a temp file.
   * @private
   */
  _persist() {
    const serialized = {
      version: 1,
      updatedAt: new Date().toISOString(),
      tenants: Object.fromEntries(this.tenants.entries()),
    }
    const tempPath = path.join(this.dataDir, `tenants.tmp.${crypto.randomUUID()}`)
    fs.writeFileSync(tempPath, JSON.stringify(serialized, null, 2), { encoding: "utf8", mode: 0o600 })
    fs.renameSync(tempPath, this.storeFilePath)
  }

  /**
   * Returns all stored tenant records.
   * @returns {Array<object>}
   */
  getAll() {
    return Array.from(this.tenants.values()).map((t) => ({ ...t }))
  }

  /**
   * Retrieves a single tenant by ID.
   * @param {string} tenantId
   * @returns {object|null}
   */
  get(tenantId) {
    try {
      const validId = validateTenantId(tenantId)
      const record = this.tenants.get(validId)
      return record ? { ...record } : null
    } catch {
      return null
    }
  }

  /**
   * Retrieves all tenants belonging to a given ownerId.
   * @param {string} ownerId
   * @returns {Array<object>}
   */
  getByOwnerId(ownerId) {
    if (!ownerId) return []
    const target = String(ownerId)
    return Array.from(this.tenants.values())
      .filter((t) => t.ownerId === target)
      .map((t) => ({ ...t }))
  }

  /**
   * Registers a new tenant and sets up isolated filesystem paths.
   *
   * @param {object} params
   * @param {string} params.tenantId
   * @param {string} [params.name]
   * @param {string} [params.plan]
   * @param {object} [params.metadata]
   * @param {string} [params.ownerId]
   * @returns {object} The created tenant record.
   */
  create({ tenantId, name = "", plan = "standard", metadata = {}, ownerId = null }) {
    const validId = validateTenantId(tenantId)

    if (this.tenants.has(validId)) {
      throw new TenantAlreadyExistsError(validId)
    }

    const tenantDir = path.join(this.tenantsBaseDir, validId)
    const sessionDir = path.join(tenantDir, "sessions")
    const dbPath = path.join(tenantDir, "database.json")

    // Provision tenant storage directories safely
    if (!fs.existsSync(sessionDir)) {
      fs.mkdirSync(sessionDir, { recursive: true, mode: 0o700 })
    }

    const now = new Date().toISOString()
    const record = {
      id: validId,
      name: (name || validId).trim().slice(0, 100),
      plan: (plan || "standard").trim().toLowerCase().slice(0, 32),
      desiredState: "STOPPED",
      ownerId: ownerId ? String(ownerId) : null,
      sessionDir,
      dbPath,
      createdAt: now,
      updatedAt: now,
      lastStartedAt: null,
      lastStoppedAt: null,
      metadata: typeof metadata === "object" && metadata !== null ? metadata : {},
    }

    this.tenants.set(validId, record)
    this._persist()
    return { ...record }
  }

  /**
   * Updates mutable fields on a tenant record.
   *
   * @param {string} tenantId
   * @param {object} updates
   * @returns {object} Updated tenant record.
   */
  update(tenantId, updates = {}) {
    const validId = validateTenantId(tenantId)
    const existing = this.tenants.get(validId)
    if (!existing) {
      throw new TenantNotFoundError(validId)
    }

    const allowedFields = ["name", "plan", "desiredState", "lastStartedAt", "lastStoppedAt", "metadata", "ownerId"]
    let hasChanges = false

    for (const key of allowedFields) {
      if (updates[key] !== undefined) {
        existing[key] = updates[key]
        hasChanges = true
      }
    }

    if (hasChanges) {
      existing.updatedAt = new Date().toISOString()
      this._persist()
    }

    return { ...existing }
  }

  /**
   * Deletes a tenant registration.
   * Per safety requirements: does NOT automatically delete session or database files.
   *
   * @param {string} tenantId
   * @returns {boolean}
   */
  delete(tenantId) {
    const validId = validateTenantId(tenantId)
    if (!this.tenants.has(validId)) {
      throw new TenantNotFoundError(validId)
    }
    const deleted = this.tenants.delete(validId)
    if (deleted) this._persist()
    return deleted
  }
}
