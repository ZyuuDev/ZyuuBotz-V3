import * as os from "os"
import fs from "fs"
import path from "path"
import { validateSafePath } from "../../lib/security.js"

let handler = async (m, { usedPrefix, command, text, __dirname }) => {
  if (!text) return m.reply(`Mau disimpan kemana?\n\n*Contoh:*\n${usedPrefix + command} group/afk.js`)
  if (!m.quoted?.text) return m.reply(`Balas pesan nya!`)

  const normalized = text.trim()
  const targetFile = /\.[a-zA-Z0-9]+$/.test(normalized) ? normalized : `${normalized}.js`
  const pluginsBase = path.resolve(__dirname)

  let dir
  try {
    dir = validateSafePath(pluginsBase, targetFile)
  } catch (err) {
    return m.reply(`Security Alert: ${err.message}`)
  }

  try {
    await fs.promises.writeFile(dir, m.quoted.text)
    m.reply(`Disimpan di '${dir.replace(__dirname, `${os.platform() == "win32" ? "\\" : "/"}plugins`)}'`)
  } catch (e) {
    console.log(e)
    return m.reply(`Error: Gagal menyimpan file: ${e.message}`)
  }
}

handler.help = ["saveplugin"]
handler.tags = ["mods"]
handler.command = /^((save|sf)(plugins?)?|pluginsave)$/i
handler.mods = true
handler.platformOnly = true
export default handler
