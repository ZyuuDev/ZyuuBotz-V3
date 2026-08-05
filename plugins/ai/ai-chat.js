import { fetchData } from "../../lib/func.js"

let handler = async (m, { conn, text, usedPrefix, command, senderKey }) => {
  if (!text) return m.reply(`Masukkan teks pertanyaan!\n\n*Contoh:*\n${usedPrefix + command} Siapa presiden pertama Indonesia?`)

  try {
    conn.aichat = conn.aichat || {}
    if (!conn.aichat[senderKey]) conn.aichat[senderKey] = []

    await conn.loading(m, conn)

    const url = global.API("ryhar", "/ai/chat-ai")
    const body = {
      text: text,
      history: conn.aichat[senderKey]
    }

    const res = await fetchData(url, body, "POST")
    if (res && res.success) {
      conn.aichat[senderKey].push({ role: "user", content: text })
      conn.aichat[senderKey].push({ role: "assistant", content: res.data })

      if (conn.aichat[senderKey].length > 20) conn.aichat[senderKey].splice(0, 2)

      await m.reply(res.data)
    } else {
      await m.reply("Terjadi kesalahan saat memproses permintaan dari API.")
    }
  } catch (error) {
    console.error(error)
    await m.reply("Gagal menghubungi server AI.")
  } finally {
    await conn.loading(m, conn, true)
  }
}

handler.help = ["ai"]
handler.tags = ["ai"]
handler.command = /^(ai|chat)$/i
handler.limit = true

export default handler

