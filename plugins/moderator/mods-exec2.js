import cp, { exec as _exec } from "child_process"
import { promisify } from "util"
import { isHostExecEnabled } from "../../lib/security.js"

let exec = promisify(_exec).bind(cp)
let handler = async (m, { conn, command, text }) => {
  if (!isHostExecEnabled()) {
    return m.reply("Security Alert: Host shell execution is disabled.")
  }
  if (global.conn.user.jid != conn.user.jid) return
  let o
  try {
    o = await exec(command.trimStart() + " " + text.trimEnd())
  } catch (e) {
    o = e
  } finally {
    let { stdout, stderr } = o
    if (stdout.trim()) conn.sendMessage(m.chat, { text: stdout }, { quoted: m })
    if (stderr.trim()) conn.sendMessage(m.chat, { text: stderr }, { quoted: m })
  }
}
handler.help = ["$"]
handler.tags = ["mods"]
handler.customPrefix = /^[$] /
handler.command = new RegExp()
handler.mods = true
handler.platformOnly = true
export default handler
