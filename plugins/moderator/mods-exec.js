import syntaxerror from "syntax-error"
import { format } from "util"
import { fileURLToPath } from "url"
import { dirname } from "path"
import { createRequire } from "module"
import { isHostExecEnabled } from "../../lib/security.js"

const __dirname = dirname(fileURLToPath(import.meta.url))
const require = createRequire(__dirname)

let handler = async (m, _2) => {
  if (!isHostExecEnabled()) {
    return m.reply("Security Alert: Dynamic host code execution is disabled.")
  }
  let { conn, usedPrefix, noPrefix, args, groupMetadata } = _2
  let _return
  let _syntax = ""
  let _text = (/^=/.test(usedPrefix) ? "return " : "") + noPrefix
  let old = m.exp * 1
  try {
    let i = 15
    let f = {
      exports: {},
    }
    let exec = new (async () => {}).constructor("print", "m", "handler", "require", "conn", "Array", "process", "args", "groupMetadata", "module", "exports", "argument", _text)
    _return = await exec.call(
      conn,
      (...args) => {
        if (--i < 1) return
        console.log(...args)
        return conn.sendMessage(m.chat, { text: format(...args) }, { quoted: m })
      },
      m,
      handler,
      require,
      conn,
      CustomArray,
      process,
      args,
      groupMetadata,
      f,
      f.exports,
      [conn, _2],
    )
  } catch (e) {
    let err = syntaxerror(_text, "Execution Function", {
      allowReturnOutsideFunction: true,
      allowAwaitOutsideFunction: true,
      sourceType: "module",
    })
    if (err) _syntax = "```" + err + "```\n\n"
    _return = e
  } finally {
    conn.sendMessage(m.chat, { text: _syntax + format(_return) }, { quoted: m })
    m.exp = old
  }
}

handler.help = [">", "=>"]
handler.tags = ["mods"]
handler.customPrefix = /^=?>> /
handler.command = /(?:)/i
handler.mods = true
handler.platformOnly = true
export default handler

class CustomArray extends Array {
  constructor(...args) {
    if (typeof args[0] == "number") return super(Math.min(args[0], 10000))
    else return super(...args)
  }
}
