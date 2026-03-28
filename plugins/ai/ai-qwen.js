import fetch from "node-fetch"

const SESSION_TIMEOUT_MS = 10 * 60 * 1000 // 10 minutes

/**
 * Call /ai/qwen-ai via POST and return the response data string.
 * @param {string} apiKey
 * @param {string} text
 * @param {Array<{role:string, content:string}>} history
 * @returns {Promise<string>}
 */
async function callQwenApi(apiKey, text, history) {
  const url = global.API("ryhar", "/ai/qwen-ai")
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-apikey": apiKey,
    },
    body: JSON.stringify({ text, history }),
  })

  if (!res.ok) throw new Error(`Qwen API responded with status ${res.status}`)

  const json = await res.json()
  if (!json.success) throw new Error(json.message || "Qwen API returned failure")

  return json.data
}

/**
 * Initialise or refresh the per-user Qwen session on conn.
 * @param {object} conn
 * @param {string} senderKey
 * @returns {{ history: Array, timeOut: ReturnType<typeof setTimeout> }}
 */
function getOrCreateSession(conn, senderKey) {
  if (!conn.qwen) conn.qwen = {}

  if (senderKey in conn.qwen) {
    clearTimeout(conn.qwen[senderKey].timeOut)
  } else {
    conn.qwen[senderKey] = { history: [] }
  }

  conn.qwen[senderKey].timeOut = setTimeout(() => {
    delete conn.qwen[senderKey]
  }, SESSION_TIMEOUT_MS)

  return conn.qwen[senderKey]
}

const handler = async (m, { conn, usedPrefix, command, text, senderKey }) => {
  try {
    if (!text) return m.reply(`Masukan text!\n\nContoh:\n${usedPrefix + command} siapa kamu`)

    await conn.loading(m, conn)

    const session = getOrCreateSession(conn, senderKey)
    const apiKey = global.config.APIKeys[global.config.APIs["ryhar"]]

    const response = await callQwenApi(apiKey, text, session.history)

    session.history.push({ role: "user", content: text }, { role: "assistant", content: response })

    await m.reply(response.trim(), false, false, { smlcap: false })
  } finally {
    await conn.loading(m, conn, true)
  }
}

handler.help = ["qwen"]
handler.tags = ["ai"]
handler.command = /^(qwen(ai)?)$/i
handler.limit = true
export default handler
