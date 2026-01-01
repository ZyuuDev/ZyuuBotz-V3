import fetch from "node-fetch"
import fs from "fs"
import store from "./store.js"

export const storeData = store.makeInMemoryStore()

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

export const ephemeral = (m) => {
  const duration = storeData?.chats?.[m?.chat]?.metadata?.ephemeralDuration || storeData?.chats?.[m?.chat]?.ephemeralDuration

  return duration || false
}
