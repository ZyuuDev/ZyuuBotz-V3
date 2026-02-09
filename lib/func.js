import fetch from "node-fetch"
import fs from "fs"
import moment from "moment-timezone"

export async function fetchData(url, headers, method = "GET") {
  try {
    const response = await fetch(url, {
      method: method,
      headers: headers,
    })
    const data = await response.json()
    return data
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
export const isNumber = (x) => typeof x === "number" && !isNaN(x) && isFinite(x)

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

export const toRupiah = (number) => {
  if (!isNumber(number)) return "0"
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
