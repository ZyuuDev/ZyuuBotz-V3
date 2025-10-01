// plugins/jadibot/stopjadibot.js
import fs from "fs"
import path from "path"
import os from "os"

const digit = (s = "") => String(s).replace(/[^0-9]/g, "")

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

async function notifyStopped(num) {
  try {
    await (global.conn || global?.primaryConn || global?.mainConn)?.sendMessage(`${num}@s.whatsapp.net`, { text: `Terimakasih sudah sewa jadibot _Mahiru MD_\nBot Telah dimatikan oleh owner, mau perpanjangan? Chat Owner Saja Atau bisa otomatis dengan cara\nKetik *.jadibot ${num}` })
  } catch {}
}

async function replySuccess(conn, m, num) {
  try {
    await conn.reply(m.chat, `Berhasil mematikan jadidbot *${num}* dan menghapus sesi.`, m)
  } catch {}
}

let handler = async (m, { conn, text }) => {
  if (!global.conns) global.conns = []

  const num = digit(text || "")

  if (conn !== global.conn && !num) {
    try {
      await conn.reply(m.chat, "Mematikan jadibot ini…", m)
    } catch {}
    const myNum = digit(conn.__number || conn.user?.id || "")
    // Tutup koneksi ya<
    try {
      await conn.ws.close()
    } catch {}
    const i = global.conns.indexOf(conn)
    if (i >= 0) global.conns.splice(i, 1)
    // Hapus sesi
    try {
      const dir = authDirOf(myNum)
      if (dir) fs.rmSync(dir, { recursive: true, force: true })
    } catch {}
    delMeta(myNum)
    // teks terhubung dari bot utama ke jadibot
    await replySuccess(global.conn || conn, m, myNum)
    await notifyStopped(myNum)
    return
  }

  // Dari bot utama atau dev/owner
  if (!num) return conn.reply(m.chat, "Contoh: *.stopbot 6281234567890*", m)

  const child = global.conns.find((c) => digit(c.__number || c.user?.id || "") === num)
  if (!child) return conn.reply(m.chat, `Jadibot ${num} tidak ditemukan.`, m)

  try {
    await conn.reply(m.chat, `Mematikan jadibot ${num}…`, m)
  } catch {}

  try {
    await child.ws.close()
  } catch {}
  const idx = global.conns.indexOf(child)
  if (idx >= 0) global.conns.splice(idx, 1)
  // Hapus sesi
  try {
    const dir = authDirOf(num)
    if (dir) fs.rmSync(dir, { recursive: true, force: true })
  } catch {}
  delMeta(num)
  // kirim teks mati bot ke jadubot
  await replySuccess(conn, m, num)
  await notifyStopped(num)
}
handler.help = ["stopbot"]
handler.tags = ["jadibot", "mods"]
handler.command = /^(stopbot|stopjadibot)$/i
handler.mods = true
export default handler
