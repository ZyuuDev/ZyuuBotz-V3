import path from "node:path"
import fs from "node:fs"
import crypto from "node:crypto"
import { fileURLToPath } from "node:url"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const projectRoot = path.resolve(__dirname, "..")

// Ensure data directories exist
const dataDir = process.env.CONTROL_PLANE_DATA_DIR || path.join(projectRoot, "data", "control-plane")
const tenantsDataDir = process.env.CONTROL_PLANE_TENANTS_DIR || path.join(projectRoot, "data", "tenants")

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true })
}
if (!fs.existsSync(tenantsDataDir)) {
  fs.mkdirSync(tenantsDataDir, { recursive: true })
}

/**
 * Resolves or bootstraps the administrative key.
 * Never defaults to hardcoded strings like "admin" or "password".
 * If not supplied in env, generates a cryptographically random token and saves to .admin_key.
 */
function resolveAdminKey() {
  if (process.env.CONTROL_PLANE_ADMIN_KEY && process.env.CONTROL_PLANE_ADMIN_KEY.trim()) {
    return process.env.CONTROL_PLANE_ADMIN_KEY.trim()
  }

  const keyFilePath = path.join(dataDir, ".admin_key")
  if (fs.existsSync(keyFilePath)) {
    try {
      const stored = fs.readFileSync(keyFilePath, "utf8").trim()
      if (stored) return stored
    } catch (err) {
      console.warn(`[ControlPlane] Could not read ${keyFilePath}: ${err.message}`)
    }
  }

  const generatedKey = crypto.randomBytes(32).toString("hex")
  try {
    fs.writeFileSync(keyFilePath, generatedKey, { mode: 0o600 })
    console.info(`[ControlPlane] Initialized bootstrap admin key in: ${keyFilePath}`)
  } catch (err) {
    console.warn(`[ControlPlane] Could not persist .admin_key: ${err.message}`)
  }
  return generatedKey
}

const isTestModeEnv = () => process.env.NODE_ENV === "test" || process.env.TEST_WORKER_OVERRIDE === "true"
const allowMockWorkerEnv = () => Boolean(isTestModeEnv() && process.env.ENABLE_TEST_MOCK_WORKER === "true")
const botRoot = path.resolve(process.env.SAAS_BOT_ROOT || path.join(projectRoot, "..", "script-zyuubotz", "script"))
const productionScript = path.join(botRoot, "saas-worker.js")
const mockScript = path.join(projectRoot, "test", "fixtures", "mock-worker.js")

export const config = {
  projectRoot,
  dataDir,
  tenantsDataDir,
  host: process.env.CONTROL_PLANE_HOST || "127.0.0.1",
  port: parseInt(process.env.CONTROL_PLANE_PORT || "4000", 10),
  adminKey: resolveAdminKey(),
  autoReconcile: process.env.AUTO_RECONCILE === "true",
  trustProxy: process.env.TRUST_PROXY === "true",
  maxTenantsPerUser: parseInt(process.env.MAX_TENANTS_PER_USER || "3", 10),
  allowedOrigins: process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(",").map((s) => s.trim()).filter(Boolean)
    : ["http://127.0.0.1:4000", "http://localhost:4000", "http://127.0.0.1:3000", "http://localhost:3000", "http://127.0.0.1:5173", "http://localhost:5173"],
  worker: {
    executable: process.execPath,
    productionScript,
    mockScript,
    get isTestMode() {
      return isTestModeEnv()
    },
    get useMockWorker() {
      return allowMockWorkerEnv()
    },
    get mainScript() {
      return this.useMockWorker ? mockScript : productionScript
    },
    maxCrashes: parseInt(process.env.WORKER_MAX_CRASHES || "5", 10),
    crashWindowMs: parseInt(process.env.WORKER_CRASH_WINDOW_MS || "60000", 10),
    backoffBaseMs: parseInt(process.env.WORKER_BACKOFF_BASE_MS || "1000", 10),
    backoffMaxMs: parseInt(process.env.WORKER_BACKOFF_MAX_MS || "30000", 10),
    maxLogLines: parseInt(process.env.WORKER_MAX_LOG_LINES || "100", 10),
    maxLogLineLength: parseInt(process.env.WORKER_MAX_LOG_LINE_LENGTH || "1000", 10),
    maxOldSpaceMb: parseInt(process.env.WORKER_MAX_OLD_SPACE_MB || "384", 10),
    maxActiveWorkers: parseInt(process.env.MAX_ACTIVE_WORKERS || "20", 10),
    shutdownGraceMs: parseInt(process.env.WORKER_SHUTDOWN_GRACE_MS || "5000", 10),
  },
}
