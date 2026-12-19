import path from "path"
import fs from "fs"

/**
 * Validates that a user-supplied relative path stays strictly within the intended base directory.
 * Prevents directory traversal (../), null byte injections, and symlink escapes.
 *
 * @param {string} baseDir Absolute or relative base directory that must contain the target.
 * @param {string} userInput User-supplied path string.
 * @param {object} [options]
 * @param {boolean} [options.allowNonExistent=true] Whether to allow paths that don't yet exist.
 * @returns {string} Fully resolved safe canonical path.
 */
export function validateSafePath(baseDir, userInput, options = {}) {
  const { allowNonExistent = true } = options

  if (typeof userInput !== "string" || !userInput.trim()) {
    throw new Error("Invalid path: input must be a non-empty string.")
  }

  // Reject null byte injection
  if (userInput.includes("\0")) {
    throw new Error("Security Violation: Path contains forbidden null byte.")
  }

  const resolvedBase = path.resolve(baseDir)
  const resolvedTarget = path.resolve(resolvedBase, userInput)

  // Verify the target path starts with the base directory path followed by separator (or is exact base)
  const isContained =
    resolvedTarget === resolvedBase || resolvedTarget.startsWith(resolvedBase + path.sep)

  if (!isContained) {
    throw new Error(`Security Violation: Path traversal escape attempt detected.`)
  }

  // Check symlink escapes if target exists
  if (fs.existsSync(resolvedTarget)) {
    try {
      const realTarget = fs.realpathSync(resolvedTarget)
      const realBase = fs.realpathSync(resolvedBase)
      const isRealContained =
        realTarget === realBase || realTarget.startsWith(realBase + path.sep)
      if (!isRealContained) {
        throw new Error(`Security Violation: Symlink points outside of allowed directory.`)
      }
    } catch (err) {
      if (err.message.startsWith("Security Violation")) throw err
      // If error is ENOENT during race condition, continue if allowNonExistent is true
      if (!allowNonExistent) throw err
    }
  } else if (!allowNonExistent) {
    throw new Error(`Path does not exist: ${resolvedTarget}`)
  }

  return resolvedTarget
}

/**
 * Validates tenant identifier to prevent directory traversal and injection.
 * @param {string} tenantId
 * @returns {string} Sanitized tenant ID.
 */
export function validateTenantId(tenantId) {
  if (typeof tenantId !== "string" || !tenantId.trim()) {
    throw new Error("Tenant ID must be a non-empty string.")
  }
  const sanitized = tenantId.trim()
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(sanitized)) {
    throw new Error(
      "Invalid Tenant ID: only alphanumeric characters, underscores, and hyphens (1-64 chars) are permitted."
    )
  }
  return sanitized
}

/**
 * Checks if the sender is an authorized Platform Developer / Platform Administrator.
 * @param {string} senderKey Normalized JID (e.g. "628xxx@s.whatsapp.net").
 * @param {object} [config] Global configuration object.
 * @returns {boolean}
 */
export function isPlatformAdmin(senderKey, config = global.config) {
  if (!senderKey || typeof senderKey !== "string") return false
  const devs = (config?.owner || [])
    .filter(([_, __, isDeveloper]) => Boolean(isDeveloper))
    .map(([num]) => num.replace(/\D/g, "") + "@s.whatsapp.net")
  return devs.includes(senderKey)
}

/**
 * Checks if the sender is a Platform Owner (developer or secondary platform owner).
 * @param {string} senderKey
 * @param {object} [config]
 * @returns {boolean}
 */
export function isPlatformOwner(senderKey, config = global.config) {
  if (!senderKey || typeof senderKey !== "string") return false
  const allOwners = (config?.owner || []).map(([num]) => num.replace(/\D/g, "") + "@s.whatsapp.net")
  return allOwners.includes(senderKey)
}

/**
 * Checks if the sender is a Tenant Bot Owner (owner of this specific bot instance).
 * In tenant context, m.fromMe indicates the message originated from this bot instance,
 * but NEVER grants platform-level host administrator rights.
 *
 * @param {string} senderKey
 * @param {object} m Message object.
 * @param {object} [config]
 * @returns {boolean}
 */
export function isTenantAdmin(senderKey, m, config = global.config) {
  if (Boolean(m?.fromMe)) return true
  return isPlatformOwner(senderKey, config)
}

/**
 * Feature flag for dangerous host code execution.
 * Default is FALSE to ensure multi-tenant security.
 * @returns {boolean}
 */
export function isHostExecEnabled() {
  return process.env.ENABLE_HOST_EXEC === "true"
}

/**
 * Comprehensive glob patterns to exclude from backups to prevent data/secret leakage.
 */
export const BACKUP_EXCLUDE_PATTERNS = [
  "**/node_modules/**",
  "**/tmp/**",
  "**/sessions/**",
  "**/data/**",
  "**/.git/**",
  "**/.env*",
  "**/config.js",
  "**/config.js.bak",
  "**/database.json*",
  "**/*.zip",
  "**/*.sqlite*",
  "**/*.log",
  "**/store/image/**",
  "**/store/video/**",
]
