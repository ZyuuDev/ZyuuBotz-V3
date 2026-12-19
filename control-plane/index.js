import { config } from "./config.js"
import { TenantStore } from "./tenant-store.js"
import { UserStore } from "./user-store.js"
import { ProcessManager } from "./process-manager.js"
import { ControlPlaneServer } from "./server.js"

async function main() {
  console.log("==================================================")
  console.log("       ZYUUBOTZ SAAS CONTROL PLANE ENGINE         ")
  console.log("==================================================")

  const tenantStore = new TenantStore(config.dataDir, config.tenantsDataDir)
  const userStore = new UserStore(config.dataDir)
  const processManager = new ProcessManager({
    tenantStore,
    executable: config.worker.executable,
    mainScript: config.worker.mainScript,
    productionScript: config.worker.productionScript,
    mockScript: config.worker.mockScript,
    useMockWorker: config.worker.useMockWorker,
    saasWorker: !config.worker.useMockWorker,
    projectRoot: config.projectRoot,
    maxCrashes: config.worker.maxCrashes,
    crashWindowMs: config.worker.crashWindowMs,
    backoffBaseMs: config.worker.backoffBaseMs,
    backoffMaxMs: config.worker.backoffMaxMs,
    maxLogLines: config.worker.maxLogLines,
    maxLogLineLength: config.worker.maxLogLineLength,
    maxOldSpaceMb: config.worker.maxOldSpaceMb,
    maxActiveWorkers: config.worker.maxActiveWorkers,
    shutdownGraceMs: config.worker.shutdownGraceMs,
  })

  const server = new ControlPlaneServer({
    config,
    tenantStore,
    userStore,
    processManager,
  })

  let isStopping = false
  const handleShutdown = async (signal) => {
    if (isStopping) return
    isStopping = true
    console.info(`\n[ControlPlane] Received ${signal}. Initiating graceful shutdown...`)
    try {
      await server.stop()
      console.info("[ControlPlane] Clean shutdown completed.")
      process.exit(0)
    } catch (err) {
      console.error("[ControlPlane] Error during shutdown:", err)
      process.exit(1)
    }
  }

  process.on("SIGINT", () => handleShutdown("SIGINT"))
  process.on("SIGTERM", () => handleShutdown("SIGTERM"))

  process.on("uncaughtException", (err) => {
    console.error("[ControlPlane] Uncaught Exception:", err)
  })

  process.on("unhandledRejection", (reason) => {
    console.error("[ControlPlane] Unhandled Promise Rejection:", reason)
  })

  try {
    await server.start()
    console.info(`[ControlPlane] Dashboard URL: http://${config.host}:${config.port}`)
    console.info(`[ControlPlane] Admin Authentication: Use Bearer token or X-Admin-Key`)
    console.info(`[ControlPlane] Key Location: Set CONTROL_PLANE_ADMIN_KEY or check ${config.dataDir}/.admin_key\n`)
  } catch (err) {
    console.error("[ControlPlane] Failed to start server:", err.message)
    process.exit(1)
  }
}

if (process.argv[1] && process.argv[1].endsWith("index.js")) {
  main()
}

export { main }
