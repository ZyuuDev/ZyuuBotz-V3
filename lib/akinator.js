import { execFile } from "child_process"
import { promisify } from "util"
import * as cheerio from "cheerio"

const exec = promisify(execFile)
const CURL_BIN = process.platform === "win32" ? "curl.exe" : "curl"
const USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"

export class Akinator {
  constructor({ region = "id", childMode = false } = {}) {
    this.region = region
    this.childMode = childMode ? "true" : "false"
    this.step = 1
    this.progress = 0
    this.question = ""
    this.session = ""
    this.sid = "1"
    this.isWin = false
    this.sugestion_name = ""
    this.sugestion_desc = ""
    this.sugestion_photo = ""
  }

  async execRequest(url, args) {
    const headers = [
      "-H", `User-Agent: ${USER_AGENT}`,
      "-H", "X-Requested-With: XMLHttpRequest",
    ]
    const { stdout } = await exec(CURL_BIN, [
      "-s",
      "--max-time", "15",
      ...headers,
      ...args,
      url,
    ])
    return stdout
  }

  parseSession(body, $) {
    const sessionMatch = body.match(/session:\s*['"]([^'"]+)['"]/) || body.match(/localStorage\.setItem\(['"]session['"],\s*['"]([^'"]+)['"]\)/)
    if (sessionMatch) return sessionMatch[1]
    const sessionInput = $("input[name='session'][value]").attr("value") || $("#askSoundlike > #session").attr("value")
    return sessionInput || ""
  }

  parseQuestion(body, $) {
    const textLabel = $("#question-label").text().trim()
    if (textLabel) return textLabel
    const questionMatch = body.match(/<div[^>]*id=["']question-label["'][^>]*>([\s\S]*?)<\/div>/i)
    if (questionMatch) return cheerio.load(questionMatch[1]).text().trim()
    return ""
  }

  async start() {
    let lastError = null
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const body = await this.execRequest(`https://${this.region}.akinator.com/game`, [
          "-d", `cm=${this.childMode}&sid=${this.sid}`,
        ])
        const $ = cheerio.load(body)
        this.session = this.parseSession(body, $)
        this.question = this.parseQuestion(body, $)
        this.step = 1
        this.progress = 0

        if (this.session && this.question) return
      } catch (err) {
        lastError = err
      }
    }
    throw lastError || new Error("Gagal memulai sesi Akinator")
  }

  async answer(ans) {
    const params = new URLSearchParams({
      step: String(this.step),
      progression: String(this.progress),
      sid: this.sid,
      cm: this.childMode,
      answer: String(ans),
      step_last_proposition: "",
      session: this.session,
    }).toString()

    const body = await this.execRequest(`https://${this.region}.akinator.com/answer`, [
      "-H", "Content-Type: application/x-www-form-urlencoded; charset=UTF-8",
      "-d", params,
    ])

    const data = JSON.parse(body)
    if (data.completion !== "OK") {
      throw new Error(`Akinator error: ${data.completion}`)
    }

    if (data.id_proposition) {
      this.isWin = true
      this.sugestion_name = data.name_proposition
      this.sugestion_desc = data.description_proposition
      this.sugestion_photo = data.photo
      return
    }

    this.step = parseInt(data.step)
    this.progress = parseFloat(data.progression)
    this.question = data.question
  }
}

