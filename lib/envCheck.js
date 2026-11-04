import chalk from "chalk"
import { rawLog } from "./customLogger.js"

const FEATURE_GROUPS = [
  {
    name: "Digiflazz (TopUp & Pulsa)",
    key: "digiflazz",
    envs: ["DIGIFLAZZ_USERNAME", "DIGIFLAZZ_APIKEY"],
  },
  {
    name: "Google (Email Verification)",
    key: "google",
    envs: ["GOOGLE_EMAIL", "GOOGLE_PASSWORD"],
  },
  {
    name: "NVIDIA AI",
    key: "nvidia",
    envs: ["NVIDIA_APIKEY"],
  },
  {
    name: "Gemini AI",
    key: "gemini",
    envs: ["GEMINI_APIKEY"],
  },
  {
    name: "Midtrans (Payment Gateway)",
    key: "midtrans",
    envs: ["MIDTRANS_SERVER_KEY", "MIDTRANS_CLIENT_KEY"],
  },
  {
    name: "Telegram Bot (Auto Backup)",
    key: "telegram",
    envs: ["BOT_TELE_TOKEN", "TELE_CHAT_ID"],
  },
  {
    name: "Panel Store API",
    key: "panelStore",
    check: () => Boolean(global.config?.APIKeys?.[global.config?.APIs?.panelStore]),
    missingMsg: "API Key belum diisi pada config.js",
  },
]

export function checkEnv() {
  global.features = {}

  rawLog(chalk.cyanBright("\n╭──────────────────────────────────────────────────────╮"))
  rawLog(chalk.cyanBright("│                 SYSTEM FEATURE CHECK                 │"))
  rawLog(chalk.cyanBright("╰──────────────────────────────────────────────────────╯\n"))

  let disabledCount = 0

  for (const group of FEATURE_GROUPS) {
    const paddedName = group.name.padEnd(30, " ")
    const isEnabled = group.check ? group.check() : group.envs.every((env) => Boolean(process.env[env]))

    if (!isEnabled) {
      const missingText = group.check ? group.missingMsg : "Missing ENV: " + group.envs.filter((env) => !process.env[env]).join(", ")
      global.features[group.key] = false
      disabledCount++
      rawLog(`  ${chalk.whiteBright(paddedName)} ${chalk.bgRed.whiteBright(" DISABLED ")}`)
      rawLog(`    ${chalk.gray(missingText)}\n`)
    } else {
      global.features[group.key] = true
      rawLog(`  ${chalk.whiteBright(paddedName)} ${chalk.bgGreen.whiteBright(" ENABLED  ")}\n`)
    }
  }

  if (disabledCount > 0) {
    rawLog(chalk.yellow(`  ${disabledCount} fitur dinonaktifkan.`))
    rawLog(chalk.gray("  (Lengkapi konfigurasi atau variabel ENV di atas untuk mengaktifkan)\n"))
  } else {
    rawLog(chalk.green("  Semua fitur berhasil diaktifkan!\n"))
  }

  return global.features
}
