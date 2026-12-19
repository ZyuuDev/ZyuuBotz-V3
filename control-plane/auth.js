import crypto from "node:crypto"

// In-memory rate limiting map: ip -> { count, firstAttemptTime }
const loginAttempts = new Map()

/**
 * Checks and updates rate limiting for authentication attempts.
 * @param {string} ip
 * @param {number} [maxAttempts=5]
 * @param {number} [windowMs=60000]
 * @returns {{ allowed: boolean, retryAfter?: number }}
 */
export function checkLoginRateLimit(ip = "unknown", maxAttempts = 5, windowMs = 60000) {
  const now = Date.now()
  const record = loginAttempts.get(ip)

  if (!record || now - record.firstAttemptTime > windowMs) {
    loginAttempts.set(ip, { count: 1, firstAttemptTime: now })
    return { allowed: true }
  }

  if (record.count >= maxAttempts) {
    const retryAfter = Math.ceil((record.firstAttemptTime + windowMs - now) / 1000)
    return { allowed: false, retryAfter: Math.max(1, retryAfter) }
  }

  record.count += 1
  return { allowed: true }
}

/**
 * Resets rate limit counter on successful authentication.
 * @param {string} ip
 */
export function resetLoginRateLimit(ip = "unknown") {
  loginAttempts.delete(ip)
}

/**
 * Performs constant-time comparison of two strings to prevent timing attacks.
 * @param {string} a
 * @param {string} b
 * @returns {boolean}
 */
export function timingSafeEqualString(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false
  const bufA = Buffer.from(a, "utf8")
  const bufB = Buffer.from(b, "utf8")

  if (bufA.length !== bufB.length) {
    // Run dummy timingSafeEqual to avoid timing discrepancy on length check
    crypto.timingSafeEqual(bufA, bufA)
    return false
  }
  return crypto.timingSafeEqual(bufA, bufB)
}

/**
 * Extracts and validates admin credentials from HTTP request headers.
 * Never grants access based on m.fromMe, tenant ID, or client-supplied role.
 *
 * @param {import("node:http").IncomingMessage} req
 * @param {string} expectedAdminKey
 * @returns {{ authenticated: boolean, error?: string, statusCode?: number }}
 */
export function authenticateRequest(req, expectedAdminKey, options = {}) {
  const { applyRateLimit = false, clientIp: explicitClientIp } = options
  const clientIp = explicitClientIp || req.socket?.remoteAddress || "127.0.0.1"

  if (applyRateLimit) {
    const rateCheck = checkLoginRateLimit(clientIp)
    if (!rateCheck.allowed) {
      return {
        authenticated: false,
        statusCode: 429,
        error: `Too many authentication attempts. Please retry after ${rateCheck.retryAfter} seconds.`,
        retryAfter: rateCheck.retryAfter,
      }
    }
  }

  // Reject credentials in URL query strings to prevent credential exposure in logs and history
  if (req.url && /[?&](?:token|key|admin[-_]?key|password|secret)=/i.test(req.url)) {
    return {
      authenticated: false,
      statusCode: 400,
      error: "Credentials in URL query parameters are strictly forbidden. Use 'Authorization: Bearer <token>' or 'X-Admin-Key' header.",
    }
  }

  if (!expectedAdminKey) {
    return {
      authenticated: false,
      statusCode: 500,
      error: "Control plane administrative key is not configured.",
    }
  }

  let token = null
  const authHeader = req.headers["authorization"]
  if (authHeader && typeof authHeader === "string") {
    const parts = authHeader.trim().split(" ")
    if (parts.length === 2 && /^bearer$/i.test(parts[0])) {
      token = parts[1]
    }
  }

  if (!token && req.headers["x-admin-key"] && typeof req.headers["x-admin-key"] === "string") {
    token = req.headers["x-admin-key"].trim()
  }

  if (!token) {
    return {
      authenticated: false,
      statusCode: 401,
      error: "Authentication required. Provide 'Authorization: Bearer <token>' or 'X-Admin-Key' header.",
    }
  }

  const isValid = timingSafeEqualString(token, expectedAdminKey)
  if (!isValid) {
    return {
      authenticated: false,
      statusCode: 403,
      error: "Forbidden: Invalid administrative credentials.",
    }
  }

  if (applyRateLimit) {
    resetLoginRateLimit(clientIp)
  }

  return { authenticated: true }
}

/**
 * Authenticates customer request using bearer token stored in UserStore.
 *
 * @param {import("node:http").IncomingMessage} req
 * @param {import("./user-store.js").UserStore} userStore
 * @param {object} [options]
 * @returns {{ authenticated: boolean, user?: object, session?: object, error?: string, statusCode?: number }}
 */
export function authenticateCustomerRequest(req, userStore, options = {}) {
  // Reject credentials in URL query strings
  if (req.url && /[?&](?:token|key|admin[-_]?key|password|secret|session)=/i.test(req.url)) {
    return {
      authenticated: false,
      statusCode: 400,
      error: "Credentials in URL query parameters are strictly forbidden. Use 'Authorization: Bearer <token>' header.",
    }
  }

  if (!userStore) {
    return {
      authenticated: false,
      statusCode: 500,
      error: "User store is not configured.",
    }
  }

  let token = null
  const authHeader = req.headers["authorization"]
  if (authHeader && typeof authHeader === "string") {
    const parts = authHeader.trim().split(" ")
    if (parts.length === 2 && /^bearer$/i.test(parts[0])) {
      token = parts[1]
    }
  }

  if (!token) {
    return {
      authenticated: false,
      statusCode: 401,
      error: "Authentication required. Provide 'Authorization: Bearer <sessionToken>' header.",
    }
  }

  const authResult = userStore.validateSession(token)
  if (!authResult || !authResult.user) {
    return {
      authenticated: false,
      statusCode: 401,
      error: "Invalid or expired session token.",
    }
  }

  return {
    authenticated: true,
    user: authResult.user,
    session: authResult.session,
  }
}

