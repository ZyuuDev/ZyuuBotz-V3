import fs from "fs"
import path from "path"

let handler = async (m, { conn, text }) => {
  m.reply("Tunggu Sebentar, Sedang mengambil file Database")
  const resolvedDbPath = global.dbPath || (global.tenantId ? path.join("data", "tenants", global.tenantId, "database.json") : "./database.json")
  let sesi
  if (fs.existsSync(resolvedDbPath)) {
    sesi = fs.readFileSync(resolvedDbPath)
  } else if (global.db?.data) {
    sesi = Buffer.from(JSON.stringify(global.db.data, null, 2))
  } else {
    throw new Error("Database tidak ditemukan atau belum diinisialisasi")
  }
  return await conn.sendMessage(m.chat, { document: sesi, mimetype: "application/json", fileName: "database.json" }, { quoted: m })
}
handler.help = ["getdb"]
handler.tags = ["mods"]
handler.command = /^(getdb)$/i
handler.mods = true
export default handler
