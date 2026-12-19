import fs from "node:fs"
import path from "node:path"
import crypto from "node:crypto"
import { timingSafeEqualString } from "./auth.js"
import { validateTenantId } from "../lib/security.js"

export class UserStore {
  /**
   * @param {string} dataDir Directory where users.json and sessions.json are stored.
   */
  constructor(dataDir) {
    this.dataDir = dataDir
    this.usersFilePath = path.join(dataDir, "users.json")
    this.sessionsFilePath = path.join(dataDir, "sessions.json")
    this.users = new Map() // id -> user
    this.sessions = new Map() // token -> session
    this.isInitialized = false
  }

  /**
   * Initializes the user store and active sessions from disk.
   */
  async init() {
    if (this.isInitialized) return
    if (!fs.existsSync(this.dataDir)) {
      fs.mkdirSync(this.dataDir, { recursive: true })
    }

    // Load users
    if (fs.existsSync(this.usersFilePath)) {
      try {
        const raw = fs.readFileSync(this.usersFilePath, "utf8")
        const parsed = JSON.parse(raw)
        if (parsed && typeof parsed.users === "object") {
          for (const [id, record] of Object.entries(parsed.users)) {
            if (record && record.username && record.passwordHash && record.salt) {
              this.users.set(id, {
                ...record,
                id,
                tenantIds: Array.isArray(record.tenantIds) ? record.tenantIds : [],
              })
            }
          }
        }
      } catch (err) {
        console.error(`[UserStore] Corrupted users file: ${err.message}`)
        const backup = `${this.usersFilePath}.corrupt.${Date.now()}`
        try { fs.renameSync(this.usersFilePath, backup) } catch {}
      }
    }

    // Load sessions
    if (fs.existsSync(this.sessionsFilePath)) {
      try {
        const raw = fs.readFileSync(this.sessionsFilePath, "utf8")
        const parsed = JSON.parse(raw)
        const now = Date.now()
        if (parsed && typeof parsed.sessions === "object") {
          for (const [token, session] of Object.entries(parsed.sessions)) {
            if (session && session.userId && session.expiresAt) {
              // Only keep non-expired sessions
              if (new Date(session.expiresAt).getTime() > now) {
                this.sessions.set(token, session)
              }
            }
          }
        }
      } catch (err) {
        console.error(`[UserStore] Corrupted sessions file: ${err.message}`)
      }
    }

    this.isInitialized = true
  }

  /**
   * Persists users map atomically.
   * @private
   */
  _persistUsers() {
    const serialized = {
      version: 1,
      updatedAt: new Date().toISOString(),
      users: Object.fromEntries(this.users.entries()),
    }
    const tempPath = path.join(this.dataDir, `users.tmp.${crypto.randomUUID()}`)
    fs.writeFileSync(tempPath, JSON.stringify(serialized, null, 2), { encoding: "utf8", mode: 0o600 })
    fs.renameSync(tempPath, this.usersFilePath)
  }

  /**
   * Persists sessions map atomically.
   * @private
   */
  _persistSessions() {
    const serialized = {
      version: 1,
      updatedAt: new Date().toISOString(),
      sessions: Object.fromEntries(this.sessions.entries()),
    }
    const tempPath = path.join(this.dataDir, `sessions.tmp.${crypto.randomUUID()}`)
    fs.writeFileSync(tempPath, JSON.stringify(serialized, null, 2), { encoding: "utf8", mode: 0o600 })
    fs.renameSync(tempPath, this.sessionsFilePath)
  }

  /**
   * Strips sensitive security fields before returning user data.
   * @private
   */
  _sanitizeUser(user) {
    if (!user) return null
    const { passwordHash, salt, ...safeUser } = user
    return safeUser
  }

  validateUsername(username) {
    if (typeof username !== "string") {
      throw new Error("Username must be a string.")
    }
    const trimmed = username.trim().toLowerCase()
    if (!/^[a-z0-9_]{3,30}$/.test(trimmed)) {
      throw new Error("Username must be 3-30 characters long and contain only letters, numbers, and underscores.")
    }
    return trimmed
  }

  validateEmail(email) {
    if (typeof email !== "string") {
      throw new Error("Email must be a string.")
    }
    const trimmed = email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed) || trimmed.length > 100) {
      throw new Error("Please provide a valid email address.")
    }
    return trimmed
  }

  validatePassword(password) {
    if (typeof password !== "string" || password.length < 6 || password.length > 128) {
      throw new Error("Password must be between 6 and 128 characters long.")
    }
    return password
  }

  hashPassword(password, salt) {
    return crypto.scryptSync(password, salt, 64).toString("hex")
  }

  /**
   * Registers a new customer user.
   */
  register({ username, email, password, displayName = "" }) {
    const validUsername = this.validateUsername(username)
    const validEmail = this.validateEmail(email)
    const validPassword = this.validatePassword(password)

    // Check duplicate username or email
    for (const existing of this.users.values()) {
      if (existing.username.toLowerCase() === validUsername) {
        const err = new Error(`Username '${validUsername}' is already taken.`)
        err.statusCode = 409
        throw err
      }
      if (existing.email.toLowerCase() === validEmail) {
        const err = new Error(`Email '${validEmail}' is already registered.`)
        err.statusCode = 409
        throw err
      }
    }

    const salt = crypto.randomBytes(16).toString("hex")
    const passwordHash = this.hashPassword(validPassword, salt)
    const id = `usr_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`
    const now = new Date().toISOString()

    const record = {
      id,
      username: validUsername,
      email: validEmail,
      displayName: (displayName || validUsername).trim().slice(0, 60),
      role: "customer",
      passwordHash,
      salt,
      tenantIds: [],
      createdAt: now,
      updatedAt: now,
    }

    this.users.set(id, record)
    this._persistUsers()
    return this._sanitizeUser(record)
  }

  /**
   * Authenticates user with username or email and password.
   */
  authenticate(usernameOrEmail, password) {
    if (!usernameOrEmail || !password || typeof usernameOrEmail !== "string" || typeof password !== "string") {
      return null
    }

    const query = usernameOrEmail.trim().toLowerCase()
    let foundUser = null
    for (const user of this.users.values()) {
      if (user.username.toLowerCase() === query || user.email.toLowerCase() === query) {
        foundUser = user
        break
      }
    }

    if (!foundUser) return null

    const computedHash = this.hashPassword(password, foundUser.salt)
    const isValid = timingSafeEqualString(computedHash, foundUser.passwordHash)
    if (!isValid) return null

    return this._sanitizeUser(foundUser)
  }

  /**
   * Creates an authenticated session for a user.
   */
  createSession(userId, durationMs = 7 * 24 * 60 * 60 * 1000) {
    const user = this.users.get(userId)
    if (!user) {
      throw new Error(`Cannot create session: User '${userId}' not found.`)
    }

    const token = crypto.randomBytes(32).toString("hex")
    const now = Date.now()
    const session = {
      token,
      userId,
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(now + durationMs).toISOString(),
    }

    this.sessions.set(token, session)
    this._persistSessions()
    return session
  }

  /**
   * Validates a session token.
   */
  validateSession(token) {
    if (!token || typeof token !== "string") return null
    const session = this.sessions.get(token.trim())
    if (!session) return null

    if (Date.now() > new Date(session.expiresAt).getTime()) {
      this.sessions.delete(token.trim())
      this._persistSessions()
      return null
    }

    const user = this.users.get(session.userId)
    if (!user) return null

    return {
      user: this._sanitizeUser(user),
      session: { ...session },
    }
  }

  /**
   * Deletes a session (logout).
   */
  deleteSession(token) {
    if (!token || typeof token !== "string") return false
    const deleted = this.sessions.delete(token.trim())
    if (deleted) {
      this._persistSessions()
    }
    return deleted
  }

  /**
   * Retrieves sanitized user by ID.
   */
  getUser(userId) {
    const user = this.users.get(userId)
    return user ? this._sanitizeUser(user) : null
  }

  /**
   * Links a tenant to a user.
   */
  addTenantToUser(userId, tenantId) {
    const validTenantId = validateTenantId(tenantId)
    const user = this.users.get(userId)
    if (!user) {
      throw new Error(`User '${userId}' not found.`)
    }

    if (!user.tenantIds.includes(validTenantId)) {
      user.tenantIds.push(validTenantId)
      user.updatedAt = new Date().toISOString()
      this._persistUsers()
    }
    return this._sanitizeUser(user)
  }

  /**
   * Unlinks a tenant from a user.
   */
  removeTenantFromUser(userId, tenantId) {
    const user = this.users.get(userId)
    if (!user) return null

    user.tenantIds = user.tenantIds.filter((id) => id !== tenantId)
    user.updatedAt = new Date().toISOString()
    this._persistUsers()
    return this._sanitizeUser(user)
  }

  /**
   * Checks whether a user owns a given tenant.
   */
  userOwnsTenant(userId, tenantId, tenantStore = null) {
    if (!userId || !tenantId) return false
    const tenant = tenantStore?.get(tenantId)
    if (tenant?.ownerId) return tenant.ownerId === userId
    const user = this.users.get(userId)
    return Boolean(user?.tenantIds?.includes(tenantId))
  }
}
