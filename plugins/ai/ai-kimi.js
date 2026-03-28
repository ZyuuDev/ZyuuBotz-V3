import fetch from "node-fetch"
import uploadFile from "../../lib/uploadFile.js"

const SESSION_TIMEOUT_MS = 10 * 60 * 1000 // 10 minutes

/**
 * Build the POST body for the Kimi AI endpoint.
 * @param {string} text
 * @param {string|null} imageUrl
 * @param {Array<{role:string, content:string}>} history
 */
function buildRequestBody(text, imageUrl, history) {
  const body = { text, history }
  if (imageUrl) body.image = imageUrl
  return body
}

/**
 * Call /ai/kimi-ai via POST and return the response data string.
 * @param {string} apiKey
 * @param {object} body
 * @returns {Promise<string>}
 */
async function callKimiApi(apiKey, body) {
  const url = global.API("ryhar", "/ai/kimi-ai")
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-apikey": apiKey,
    },
    body: JSON.stringify(body),
  })

  if (!res.ok) throw new Error(`Kimi API responded with status ${res.status}`)

  const json = await res.json()
  if (!json.success) throw new Error(json.message || "Kimi API returned failure")

  return json.data
}

/**
 * Initialise or reset the per-user Kimi session on conn.
 * @param {object} conn
 * @param {string} senderKey
 */
function getOrCreateSession(conn, senderKey) {
  if (!conn.kimi) conn.kimi = {}

  if (senderKey in conn.kimi) {
    clearTimeout(conn.kimi[senderKey].timeOut)
  } else {
    conn.kimi[senderKey] = { history: [] }
  }

  conn.kimi[senderKey].timeOut = setTimeout(() => {
    delete conn.kimi[senderKey]
  }, SESSION_TIMEOUT_MS)

  return conn.kimi[senderKey]
}

const handler = async (m, { conn, usedPrefix, command, text, senderKey }) => {
  try {
    const mime = (m.msg || m).mimetype || ""
    const hasImage = /image\/(jpe?g|png|webp)/i.test(mime)

    if (!text && !hasImage) return m.reply(`Masukan text atau kirim gambar dengan caption!\n\nContoh:\n${usedPrefix + command} siapa kamu`)

    await conn.loading(m, conn)

    const session = getOrCreateSession(conn, senderKey)
    const apiKey = global.config.APIKeys[global.config.APIs["ryhar"]]

    let imageUrl = null
    if (hasImage) {
      const imageBuffer = await m.download()
      imageUrl = await uploadFile(imageBuffer)
    }

    const body = buildRequestBody(text || "", imageUrl, session.history)
    const response = await callKimiApi(apiKey, body)

    session.history.push({ role: "user", content: text || (imageUrl ? "[image]" : "") }, { role: "assistant", content: response })

    await m.reply(response.trim(), false, false, { smlcap: false })
  } finally {
    await conn.loading(m, conn, true)
  }
}

handler.help = ["kimi"]
handler.tags = ["ai"]
handler.command = /^(kimi(ai)?)$/i
handler.limit = true
export default handler
