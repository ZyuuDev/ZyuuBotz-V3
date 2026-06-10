import { setupCustomLogger, rawLog } from "./lib/customLogger.js"
setupCustomLogger()

import { join, dirname } from "path"
import { createRequire } from "module"
import { fileURLToPath } from "url"
import { setupMaster, fork } from "cluster"
import { watchFile, unwatchFile } from "fs"
import { createInterface } from "readline"
import yargs from "yargs"
import "dotenv/config"

// https://stackoverflow.com/a/50052194
const __dirname = dirname(fileURLToPath(import.meta.url))
const rl = createInterface(process.stdin, process.stdout)
import chalk from "chalk"

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function runLoadingAnimation() {
  const frames = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"]
  
  const animateStep = async (text, duration) => {
    let i = 0
    let interval = setInterval(() => {
      process.stdout.write(`\r  ${chalk.cyanBright(frames[i])} ${chalk.gray(text)}`)
      i = (i + 1) % frames.length
    }, 80)
    await sleep(duration)
    clearInterval(interval)
    process.stdout.write(`\r  ${chalk.whiteBright(text.padEnd(35))} \n`)
  }

  await animateStep("Mempersiapkan Engine Core...", 1000)
  await animateStep("Memuat Plugin Library...", 800)
  await animateStep("Membaca Konfigurasi & Database...", 1200)
  console.log(`\n  ${chalk.greenBright("Semua resources siap digunakan!")}\n`)
}

var isRunning = false
/**
 * Start a js file
 * @param {String} file `path/to/file`
 */
async function start(file) {
  if (isRunning) return
  isRunning = true
  let args = [join(__dirname, file), ...process.argv.slice(2)]
  console.log(chalk.cyanBright("╭──────────────────────────────────────────────────────╮"))
  console.log(chalk.cyanBright("│                    SYSTEM BOOTING                    │"))
  console.log(chalk.cyanBright("╰──────────────────────────────────────────────────────╯\n"))

  await runLoadingAnimation()

  setupMaster({
    exec: args[0],
    args: args.slice(1),
  })
  let p = fork()
  p.on("message", (data) => {
    console.log("[RECEIVED]", data)
    switch (data) {
      case "reset":
        p.process.kill()
        isRunning = false
        start.apply(this, arguments)
        break
      case "uptime":
        p.send(process.uptime())
        break
    }
  })
  p.on("exit", (_, code) => {
    isRunning = false
    if (code == "SIGKILL" || code == "SIGABRT") return start(file)
    console.error("[❗] Exited with code:", code)
    if (code === 0) return
    watchFile(args[0], () => {
      unwatchFile(args[0])
      start(file)
    })
  })
  let opts = new Object(yargs(process.argv.slice(2)).exitProcess(false).parse())
  if (!opts["test"])
    if (!rl.listenerCount())
      rl.on("line", (line) => {
        p.emit("message", line.trim())
      })
}

start("main.js")
