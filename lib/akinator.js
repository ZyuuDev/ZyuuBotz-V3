import { execFile } from "child_process"
import { promisify } from "util"
import * as cheerio from "cheerio"

const exec = promisify(execFile)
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
    this.cookies = []
  }

  getCookieHeader() {
    return this.cookies.join("; ")
  }

  saveCookies(headerPart) {
    for (const line of headerPart.split("\r\n")) {
      if (/^set-cookie:/i.test(line)) {
        this.cookies.push(line.replace(/^set-cookie:\s*/i, "").split(";")[0])
      }
    }
  }

  async execRequest(url, args) {
    const headers = [
      "-H", `User-Agent: ${USER_AGENT}`,
      "-H", "X-Requested-With: XMLHttpRequest",
    ]
    const cookieHeader = this.getCookieHeader()
    if (cookieHeader) headers.push("-H", `Cookie: ${cookieHeader}`)

    const { stdout } = await exec("curl.exe", ["-s", "-i", ...headers, ...args, url])
    const [headerPart, ...bodyParts] = stdout.split("\r\n\r\n")
    this.saveCookies(headerPart)
    return bodyParts.join("\r\n\r\n")
  }

  async start() {
    const body = await this.execRequest(`https://${this.region}.akinator.com/game`, [
      "-d", `cm=${this.childMode}&sid=${this.sid}`
    ])
    const $ = cheerio.load(body)
    this.session = $("#askSoundlike > #session").attr("value") || $("#session").attr("value") || ""
    this.question = $("#question-label").text().trim()
    this.step = 1
    this.progress = 0
    if (!this.session || !this.question) {
      throw new Error("Gagal memulai sesi Akinator")
    }
  }

  async answer(ans) {
    const params = new URLSearchParams({
      step: String(this.step),
      progression: String(this.progress),
      sid: this.sid,
      cm: this.childMode,
      answer: String(ans),
      step_last_proposition: "",
      session: this.session
    }).toString()

    const body = await this.execRequest(`https://${this.region}.akinator.com/answer`, [
      "-H", "Content-Type: application/x-www-form-urlencoded; charset=UTF-8",
      "-d", params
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
