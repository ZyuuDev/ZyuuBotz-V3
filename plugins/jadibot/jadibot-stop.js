import fs from "fs"
import os from "os"
import path from "path"
import { setExpiry } from "./jadibot-main.js"

let handler = async (m, { conn, text, usedPrefix, command, isMods, user }) => {
  if (conn.user?.jid && global.conn?.user?.jid && conn.user.jid !== global.conn.user.jid) {
    return conn.reply(m.chat, "Perintah ini hanya di bot utama.", m)
  }

  const num = canon(text || "")
  if (!num) return conn.reply(m.chat, `Kamu harus memasukan nomor jadibot. \n\nContoh:\n${usedPrefix + command} 6281234567890`, m)

  const isMyBot = !isMods && user.jadibotList.find((v) => v.nomor === num)
  if (!isMyBot) return conn.reply(m.chat, `Kamu tidak memiliki akses untuk menghentikan jadibot dengan nomor ${num}`, m)

  const child = global.conns.find((c) => digit(c.__number || c.user?.id || "") === num)
  if (!child) return conn.reply(m.chat, `Jadibot ${num} tidak ditemukan.`, m)

  await conn.reply(m.chat, `Mematikan jadibot ${num}…`, m)

  try {
    await child.ws.close()
  } catch {}

  const idx = global.conns.indexOf(child)
  if (idx >= 0) global.conns.splice(idx, 1)

  try {
    const dir = authDirOf(num)
    if (dir) fs.rmSync(dir, { recursive: true, force: true })
  } catch {}

  Object.values(global.db.data.users).map((u) => {
    if (u.jadibotList && u.jadibotList.find((v) => v.nomor === num)) {
      u.jadibotList = u.jadibotList.filter((v) => v.nomor !== num)
    }
  })

  delMeta(num)
  setExpiry(num)

  await conn.reply(m.chat, `Berhasil mematikan jadibot ${num} dan menghapus sesi.`, m)
}
handler.help = ["stopbot"]
handler.tags = ["jadibot"]
handler.command = /^(stopbot|stopjadibot)$/i
export default handler

const digit = (s = "") => String(s).replace(/[^0-9]/g, "")

function canon(raw) {
  let n = digit(raw || "")
  if (!n) return ""
  if (n.startsWith("00")) n = n.replace(/^00+/, "")
  if (n.startsWith("0")) n = "62" + n.slice(1) // bias ID
  return n
}

function pickBase() {
  const c = [process.env.JADIBOT_DIR && path.resolve(process.env.JADIBOT_DIR), path.join(process.cwd(), "sessions-jadibot"), path.join(process.cwd(), ".data", "sessions-jadibot"), path.join(os.tmpdir(), "elaina-jadibot")].filter(Boolean)
  for (const base of c) {
    try {
      fs.mkdirSync(base, { recursive: true, mode: 0o755 })
      fs.accessSync(base, fs.constants.W_OK)
      return base
    } catch {}
  }
  return null
}
const BASE = pickBase()
const authDirOf = (n) => (BASE ? path.join(BASE, n) : null)

function delMeta(num) {
  if (!global.jadibotMap) return
  if (global.jadibotMap instanceof Map) global.jadibotMap.delete(num)
  else delete global.jadibotMap[num]
}
