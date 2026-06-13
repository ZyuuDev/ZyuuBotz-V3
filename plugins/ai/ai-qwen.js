import { fetchData } from "../../lib/func.js"

const SESSION_TIMEOUT_MS = 10 * 60 * 1000

async function callQwenApi(text, history) {
  const url = global.API("ryhar", "/ai/qwen-ai")
  const res = await fetchData(url, { text, history }, "POST")
  if (!res.success) throw new Error(res.message || "Qwen API returned failure")
  return res.data
}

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

    const response = await callQwenApi(text, session.history)

    session.history.push({ role: "user", content: text }, { role: "assistant", content: response })

    await m.reply(response.trim(), false, false, { smlcap: false })
  } finally {
    await conn.loading(m, conn, true)
  }
}

handler.help = ["qwen"]
handler.tags = ["ai"]
handler.command = /^(qwen(ai)?|ai)$/i
handler.limit = true
export default handler
