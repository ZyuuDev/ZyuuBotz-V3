import util from "util"
import chalk from "chalk"

let isInstalled = false

// Ekspor instance log asli secara mandiri agar bisa dipakai tanpa mencemari global namespace
export const rawLog = console.log.bind(console)
export const rawError = console.error.bind(console)
export const rawWarn = console.warn.bind(console)
export const rawInfo = console.info.bind(console)

export function setupCustomLogger() {
  if (isInstalled) return
  isInstalled = true

  // Custom Functions
  console.success = (...args) => {
    const msg = util.format(...args)
    rawLog(`  ${chalk.green("[*]")} ${msg}`)
  }

  // Override Standar
  console.error = (...args) => {
    const msg = util.format(...args)
    rawLog(`  ${chalk.red("[X]")} ${chalk.redBright(msg)}`)
  }

  console.warn = (...args) => {
    const msg = util.format(...args)
    rawLog(`  ${chalk.yellow("[!]")} ${chalk.yellowBright(msg)}`)
  }

  console.info = (...args) => {
    const msg = util.format(...args)
    rawLog(`  ${chalk.cyan("[*]")} ${chalk.cyanBright(msg)}`)
  }

  console.log = (...args) => {
    const msg = util.format(...args)
    
    // Jika log berupa karakter statis ASCII dari cfonts, box frame, dll
    if (msg.includes("╭") || msg.includes("│") || msg.includes("╰") || msg.includes("═") || msg.includes("─") || msg.includes("╔") || msg.trim() === "") {
      rawLog(msg)
      return
    }

    // Default console.log style
    rawLog(`  ${chalk.gray("[-]")} ${msg}`)
  }
}
