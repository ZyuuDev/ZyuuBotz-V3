import fs from "fs"
import syntaxError from "syntax-error"
import path from "path"
import { validateSafePath } from "../../lib/security.js"

const _fs = fs.promises

let handler = async (m, { text, usedPrefix, command, __dirname }) => {
  if (!text)
    return m.reply(
      `
Penggunaan: ${usedPrefix}${command} <name file>
Contoh: 
${usedPrefix}getfile main.js
${usedPrefix}getplugin owner
`.trim()
    )

  const normalized = text.trim()
  if (/(\.env|config\.js|sessions|data|credentials)/i.test(normalized)) {
    return m.reply("Security Alert: Access to sensitive files is forbidden.")
  }

  if (/p(lugin)?|gp/i.test(command)) {
    const filename = normalized.replace(/plugin(s)\//i, "") + (/\.js$/i.test(normalized) ? "" : ".js")
    let pathFile
    try {
      pathFile = validateSafePath(path.resolve(__dirname), filename)
    } catch (err) {
      return m.reply(`Security Alert: ${err.message}`)
    }
    const file = await _fs.readFile(pathFile, "utf8")
    conn.sendMessage(m.chat, { text: file }, { quoted: m })
    const error = syntaxError(file, filename, {
      sourceType: "module",
      allowReturnOutsideFunction: true,
      allowAwaitOutsideFunction: true,
    })
    if (error) {
      await m.reply(
        `
Error found in *${filename}*:
\`\`\`
${error}
\`\`\`
`.trim()
      )
    }
  } else {
    let safeTarget
    try {
      const projectRoot = path.resolve(__dirname, "..")
      safeTarget = validateSafePath(projectRoot, normalized)
    } catch (err) {
      return m.reply(`Security Alert: ${err.message}`)
    }

    const isJavascript = /\.js$/.test(safeTarget)
    if (isJavascript) {
      const file = await _fs.readFile(safeTarget, "utf8")
      conn.sendMessage(m.chat, { text: file }, { quoted: m })
      const error = syntaxError(file, normalized, {
        sourceType: "module",
        allowReturnOutsideFunction: true,
        allowAwaitOutsideFunction: true,
      })
      if (error) {
        await m.reply(
          `
Error found in *${normalized}*:
\`\`\`
${error}
\`\`\`
`.trim()
        )
      }
    } else {
      const file = await _fs.readFile(safeTarget, "base64")
      await m.reply(Buffer.from(file, "base64"))
    }
  }
}
handler.help = ["getfile", "getplugin"]
handler.tags = ["mods"]
handler.command = /^(getfile|gf|getplugin|gp)$/i
handler.mods = true
handler.platformOnly = true
export default handler
