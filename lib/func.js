import fetch from "node-fetch"
import fs from "fs"
import moment from "moment-timezone"
import crypto from "crypto"

export async function fetchData(url, body = null, method = "GET", headers = {}) {
  try {
    if (/POST/i.test(method) && /ryhar/i.test(url)) {
      headers["x-apikey"] = global.config.APIKeys[global.config.APIs["ryhar"]]
    }

    const fetchOptions = {
      method: method.toUpperCase(),
      headers: headers,
    }

    if (body !== null && !["GET", "HEAD"].includes(method.toUpperCase())) {
      if (typeof body === "object" && !(body instanceof FormData) && !(body instanceof URLSearchParams)) {
        fetchOptions.body = JSON.stringify(body)
        if (!headers["Content-Type"] && !headers["content-type"]) {
          fetchOptions.headers["Content-Type"] = "application/json"
        }
      } else {
        fetchOptions.body = body
      }
    }

    const response = await fetch(url, fetchOptions)
    const contentType = response.headers.get("content-type") || ""

    if (contentType.includes("application/json")) {
      return await response.json()
    } else if (contentType.startsWith("image/") || contentType.startsWith("audio/") || contentType.startsWith("video/") || contentType.includes("octet-stream") || contentType.includes("application/pdf") || contentType.includes("application/zip") || contentType.includes("application/msword") || contentType.includes("application/vnd.")) {
      return await response.arrayBuffer()
    } else {
      const raw = await response.text()
      try {
        return JSON.parse(raw)
      } catch {
        return raw
      }
    }
  } catch (error) {
    console.error(error)
  }
}

export async function getAdReply(conn, title, body, thumbnail, mediaUrl, sourceUrl, isLarge = false) {
  const hwaifu = JSON.parse(fs.readFileSync("./json/hwaifu.json", "utf-8"))
  return {
    contextInfo: {
      externalAdReply: {
        showAdAttribution: isLarge,
        containsAutoReply: true,
        mediaType: 1,
        title: title,
        body: body,
        thumbnail: (await conn.getFile(thumbnail)).data,
        renderLargerThumbnail: true,
        mediaUrl: mediaUrl || hwaifu[Math.floor(Math.random() * hwaifu.length)],
        sourceUrl: sourceUrl,
      },
    },
  }
}

export const ephemeral = (conn, m) => {
  const duration = conn?.chats?.[m?.chat]?.metadata?.ephemeralDuration || conn?.chats?.[m?.chat]?.ephemeralDuration

  return duration || false
}

export const groups = (conn) => {
  const groupChats = []

  if (!conn?.chats) return groupChats

  for (const [jid, chat] of Object.entries(conn.chats)) {
    if (!chat) continue

    const isCommunity = chat.metadata?.isCommunity ?? chat.isCommunity ?? false
    const isCommunityAnnounce = chat.metadata?.isCommunityAnnounce ?? chat.isCommunityAnnounce ?? false

    if (jid.endsWith("@g.us") && chat.isChats && !isCommunity && !isCommunityAnnounce) {
      groupChats.push(jid)
    }
  }

  return groupChats
}

export const delay = (ms) => (isNumber(ms) && ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve())

export function isNumber(value) {
  return !isNaN(value) && !isNaN(parseFloat(value))
}

export const wish = () => {
  const hour = parseInt(moment.tz(process.env.TIMEZONE).format("HH"))

  if (hour >= 0 && hour < 4) return "Selamat Malam"
  if (hour >= 4 && hour < 11) return "Selamat Pagi"
  if (hour >= 11 && hour < 15) return "Selamat Siang"
  if (hour >= 15 && hour < 18) return "️Selamat Sore"
  return "Selamat Malam"
}

export function msToTime(ms) {
  return new Date(ms)
    .toLocaleString("id-ID", {
      timeZone: process.env.TIMEZONE,
      day: "2-digit",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    })
    .replace(".", ":")
}

export function msToDuration(ms) {
  if (ms <= 0) return "0 Detik"

  const units = [
    { label: "Tahun", ms: 1000 * 60 * 60 * 24 * 365 },
    { label: "Bulan", ms: 1000 * 60 * 60 * 24 * 30 },
    { label: "Hari", ms: 1000 * 60 * 60 * 24 },
    { label: "Jam", ms: 1000 * 60 * 60 },
    { label: "Menit", ms: 1000 * 60 },
    { label: "Detik", ms: 1000 },
  ]

  const result = []

  for (const u of units) {
    if (ms >= u.ms) {
      const value = Math.floor(ms / u.ms)
      ms -= value * u.ms
      result.push(`${value} ${u.label}`)
      if (result.length === 2) break
    }
  }

  return result.join(" ")
}

export function msToDurationv2(ms) {
  if (isNaN(ms) || ms <= 0) return "--"

  const units = [
    { label: "Years 🗓️", ms: 1000 * 60 * 60 * 24 * 365 },
    { label: "Months 📆", ms: 1000 * 60 * 60 * 24 * 30 },
    { label: "Days ☀️", ms: 1000 * 60 * 60 * 24 },
    { label: "Hours 🕐", ms: 1000 * 60 * 60 },
    { label: "Minute ⏰", ms: 1000 * 60 },
    { label: "Second ⏱️", ms: 1000 },
  ]

  let remaining = ms
  const result = []

  for (const u of units) {
    const value = Math.floor(remaining / u.ms)
    if (value > 0 || result.length > 0) {
      result.push(` ${String(value).padStart(2, "0")} ${u.label}`)
      remaining -= value * u.ms
    }
    if (result.length === 3) break
  }

  return result.join("\n")
}

export function timeAgo(ms) {
  if (typeof ms !== "number") throw "Parameter must be filled with number"

  const diff = +new Date() - ms
  if (diff <= 0) return "baru saja"

  const units = [
    ["tahun", 1000 * 60 * 60 * 24 * 365],
    ["bulan", 1000 * 60 * 60 * 24 * 30],
    ["hari", 1000 * 60 * 60 * 24],
    ["jam", 1000 * 60 * 60],
    ["menit", 1000 * 60],
    ["detik", 1000],
  ]

  let remaining = diff
  const result = []

  for (const [label, value] of units) {
    const amount = Math.floor(remaining / value)
    if (amount > 0) {
      result.push(`${amount} ${label}`)
      remaining -= amount * value
    }
    if (result.length === 2) break
  }

  return result.length ? result.join(" ") + " lalu" : "baru saja"
}

export const toRupiah = (input) => {
  const number = parseInt(input)
  return new Intl.NumberFormat("id-ID").format(number)
}

export const generateRandom = (length = 4, type = "alphanumeric") => {
  const types = {
    number: "0123456789",
    letter: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
    alphanumeric: "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789",
    lowercase: "abcdefghijklmnopqrstuvwxyz0123456789",
  }

  const chars = types[type] || types.alphanumeric
  return Array.from({ length }, () => chars.charAt(Math.floor(Math.random() * chars.length))).join("")
}

export const capitalize = (word) => {
  if (!word || typeof word !== "string") return ""
  return word.charAt(0).toUpperCase() + word.slice(1)
}

export async function findAsync(arr, predicate) {
  for (const item of arr) {
    if (await predicate(item)) return item
  }
  return null
}

export function ensureDefaults(target, defaults) {
  for (const [key, value] of Object.entries(defaults)) {
    if (typeof value === "number") {
      if (!isNumber(target[key])) target[key] = value
    } else if (!(key in target)) {
      target[key] = typeof value === "object" && value !== null ? (Array.isArray(value) ? [...value] : { ...value }) : value
    }
  }
  return target
}

export function levelMultiplier(level) {
  return 1 + Math.max(0, level) * 0.005
}

export function scaleReward(base, level) {
  return Math.floor(base * levelMultiplier(level))
}

export function toSHA256(str) {
  return crypto.createHash("sha256").update(str).digest("hex")
}
