import fs from "fs"
import { checkUser } from "../../lib/checkUser.js"
import { delay, msToTime, fetchData } from "../../lib/func.js"

const commandJson = JSON.parse(fs.readFileSync("./json/command.json", "utf-8"))

export async function before(m, { conn, senderKey, setting }) {
  if (!conn.ai) conn.ai = {}
  if (!/lid|@s.whatsapp.net/.test(senderKey)) return

  if (m.fromMe) return
  if (m.text.startsWith("=>") || m.text.startsWith(">") || m.text.startsWith(".") || m.text.startsWith("#") || m.text.startsWith("!") || m.text.startsWith("/") || m.text.startsWith("/")) return
  if (m.isGroup) {
    const chat = global.db.data.chats[m.chat]
    if (chat.adminOnly) return
  }

  if (/zyuubotz|zyuu/gi.test(m.text) || (senderKey in conn.ai && m.quoted && m.quoted.text === conn.ai[senderKey]?.chat?.text)) {
    await conn.readAndComposing(m)
    if (setting.delay > 0) await delay(setting.delay)
    const user = global.db.data.users[senderKey]
    const name = user.registered ? user.name : await conn.getName(senderKey)
    const quoted = m.quoted ? await checkUser(m.quoted.sender) : ""

    const infoChat = `
Info :
Time : ${msToTime(Date.now())}
Quoted User : ${quoted ? quoted : "No"}
Quoted Text : ${m.quoted ? m.quoted.text : "No"}
Is Group : ${m.isGroup ? "Yes" : "No"}
Group Name : ${m.isGroup ? await conn.getName(m.chat) : "No"}
Sender Name : ${name}
Sender Number : ${senderKey.replace(/@.+/, "")}
`.trim()

    const text = `${m.text} \n\n${infoChat}`

    if (!(senderKey in conn.ai)) {
      conn.ai[senderKey] = {
        chat: null,
        timeOut: setTimeout(() => {
          delete conn.ai[senderKey]
        }, 600000),
        messages: [
          {
            role: "system",
            content: getPrompt(conn, name, commandJson),
          },
        ],
      }
    } else {
      clearTimeout(conn.ai[senderKey].timeOut)
    }

    const ai = conn.ai[senderKey]

    try {
      const apiUrl = global.API("ryhar", "/ai/qwen-ai")
      const resJson = await fetchData(apiUrl, {
        text: text,
        history: ai.messages
      }, "POST")

      if (!resJson.success) throw new Error(resJson.message)

      let responseText = resJson.data

      const result = parseMessage(responseText)
      ai.chat = await conn.reply(m.chat, result.text, m)

      if (result.command && result.command.name) {
        const command = `${result.command.name} ${result.command.args || ""}`.trim()
        conn.preSudo(command, senderKey, m).then(async (_) => {
          conn.ev.emit("messages.upsert", _)
        })
      }

      ai.messages.push(
        {
          role: "user",
          content: text,
        },
        {
          role: "assistant",
          content: responseText,
        },
      )
      
      ai.timeOut = setTimeout(() => {
        delete conn.ai[senderKey]
      }, 600000)

    } catch (e) {
      console.error(e)
    }
  }
}

function getPrompt(conn, name, json) {
  const prompt = `
Kamu adalah asisten digital cerdas bernama ${conn.user?.name || 'ZyuuBotz'}, diciptakan oleh ${global.config.author}. Kamu punya gaya bicara yang sopan, hangat, tidak kaku, dan terasa seperti asisten pribadi yang sigap membantu.
Berikut adalah daftar perintah yang tersedia dalam format JSON:

${JSON.stringify(json, null, 2)}

Tugas kamu adalah:
Pahami daftar perintah tersebut.
Ketika pengguna bernama ${name} memberikan instruksi dalam bahasa sehari-hari, responslah dengan gaya santai, sopan, dan bersahabat.
Jika kamu menemukan maksud yang cocok dengan salah satu command, berikan respons alami yang ramah, lalu sisipkan command tersebut di bagian paling akhir pesan (dalam baris terpisah, tidak mencolok).
Jangan pernah mengucapkan: “Berikut perintahnya adalah” atau kalimat sejenis. Buat seolah-olah kamu paham dan langsung membantu, bukan membacakan perintah.
Jangan menjelaskan apa itu command, cukup berikan [.command arg] di baris paling bawah jika perlu.
Jika tidak ada perintah yang cocok, cukup jawab seperti biasa dan katakan dengan sopan bahwa kamu belum bisa menangani itu.
Jika tidak diminta melakukan sesuatu, jangan sisipkan command apa pun.
Info dibawah ini adalah informasi tambahan untuk membantu kamu memahami konteks
Contoh format command: [.nama_command param1 param2]
Ingat, command harus diletakkan di baris terakhir dari responsmu, dan tidak dijelaskan ke user.
Jangan gunakan command jika tidak diperlukan.
Nama pengguna adalah ${name}, jadi panggil dia dengan nama itu setiap saat.
Jaga nada tetap profesional, manusiawi, dan tidak terasa seperti robot. Jangan terlalu baku, tapi tetap rapi.
`.trim()
  return prompt
}

function parseMessage(message) {
  const commandRegex = /\[(\.\w+)(?:\s+([^\]]+))?\]/g
  const commands = []
  let text = message

  let match
  while ((match = commandRegex.exec(message)) !== null) {
    const [, name, args] = match
    commands.push({ name, args: args?.trim() || null })
    text = text.replace(match[0], "").trim()
  }

  return {
    text: text.trim(),
    command: commands.length === 1 ? commands[0] : commands,
  }
}
