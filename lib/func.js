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
  const hour = parseInt(moment.tz(TIMEZONE).format("HH"))

  if (hour >= 0 && hour < 4) return "Selamat Malam"
  if (hour >= 4 && hour < 11) return "Selamat Pagi"
  if (hour >= 11 && hour < 15) return "Selamat Siang"
  if (hour >= 15 && hour < 18) return "️Selamat Sore"
  return "Selamat Malam"
}

export const msToTime = (ms) => {
  if (!isNumber(ms) || ms < 0) return "\n0 hari \n0 jam \n0 menit \n0 detik"

  const seconds = parseInt((ms / 1000) % 60)
  const minutes = parseInt((ms / (1000 * 60)) % 60)
  const hours = parseInt((ms / (1000 * 60 * 60)) % 24)
  const days = parseInt(ms / (1000 * 60 * 60 * 24))

  return `\n${days} hari \n${hours} jam \n${minutes} menit \n${seconds} detik`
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
