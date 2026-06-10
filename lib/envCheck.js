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
    name: "Panel (Pterodactyl)",
    key: "panel",
    envs: ["PANEL_API_URL", "PANEL_API_KEY", "DEFAULT_NODE_ID", "NEST_ID", "EGG_ID"],
  },
  {
    name: "Telegram Bot (Auto Backup)",
    key: "telegram",
    envs: ["BOT_TELE_TOKEN", "TELE_CHAT_ID"],
  },
]

export function checkEnv() {
  global.features = {}

  rawLog(chalk.cyanBright("\n╭──────────────────────────────────────────────────────╮"))
  rawLog(chalk.cyanBright("│                 SYSTEM FEATURE CHECK                 │"))
  rawLog(chalk.cyanBright("╰──────────────────────────────────────────────────────╯\n"))

  let disabledCount = 0

  for (const group of FEATURE_GROUPS) {
    const missing = group.envs.filter((env) => !process.env[env])
    const paddedName = group.name.padEnd(30, " ")

    if (missing.length > 0) {
      global.features[group.key] = false
      disabledCount++
      rawLog(`  ${chalk.red(">")}  ${chalk.whiteBright(paddedName)} ${chalk.bgRed.whiteBright(" DISABLED ")}`)
      rawLog(`     ${chalk.gray("└─ Missing ENV: " + missing.join(", "))}\n`)
    } else {
      global.features[group.key] = true
      rawLog(`  ${chalk.green(">")}  ${chalk.whiteBright(paddedName)} ${chalk.bgGreen.whiteBright(" ENABLED  ")}\n`)
    }
  }

  if (disabledCount > 0) {
    rawLog(chalk.yellow(`  [!] ${disabledCount} fitur dinonaktifkan.`))
    rawLog(chalk.gray(`  (Lengkapi variabel ENV di atas pada file .env untuk mengaktifkan)\n`))
  } else {
    rawLog(chalk.green(`  [*] Semua fitur berhasil diaktifkan!\n`))
  }

  return global.features
}
