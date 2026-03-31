import uploadFile from "../../lib/uploadFile.js"
import { fetchData } from "../../lib/func.js"

const SESSION_TIMEOUT_MS = 10 * 60 * 1000

function buildRequestBody(text, imageUrl, history) {
  const body = { text, history }
  if (imageUrl) body.image = imageUrl
  return body
}

async function callKimiApi(body) {
  const url = global.API("ryhar", "/ai/kimi-ai")
  const res = await fetchData(url, body, "POST")
  if (!res.success) throw new Error(res.message || "Kimi API returned failure")
  return res.data
}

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

    let imageUrl = null
    if (hasImage) {
      const imageBuffer = await m.download()
      imageUrl = await uploadFile(imageBuffer)
    }

    const body = buildRequestBody(text || "", imageUrl, session.history)
    const response = await callKimiApi(body)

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
