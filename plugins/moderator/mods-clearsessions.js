import { readdirSync, rmSync, existsSync } from "fs"
import path from "path"

let handler = async (m, { conn }) => {
  const dir = global.authFile || "./sessions"
  if (!existsSync(dir)) {
    return m.reply("Sesi direktori tidak ditemukan.")
  }
  const files = readdirSync(dir).filter((v) => v !== "creds.json")
  for (const f of files) {
    try {
      rmSync(path.join(dir, f), { force: true })
    } catch (err) {}
  }
  await m.reply(`Berhasil membersihkan ${files.length} file cache sesi.`)
}
handler.help = ["clearsession"]
handler.tags = ["mods"]
handler.command = /^(clear(sesi|session))$/i
handler.mods = true
export default handler
