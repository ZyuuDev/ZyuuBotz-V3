import Panel from "../../lib/panel.js"
import fs from "fs"
import { toRupiah, msToDuration, capitalize } from "../../lib/func.js"

let panelPrice = []
try {
  panelPrice = JSON.parse(fs.readFileSync("./json/panelPrice.json", "utf-8"))
} catch (error) {
  console.error("Error loading panelPrice.json:", error)
  panelPrice = []
}

const panel = new Panel()

let handler = async (m, { conn, text, command, usedPrefix, senderKey }) => {
  const bot = global.db.data.bots
  const panelData = Object.values(bot.panel || {})
  const prefix = usedPrefix + command

  if (!panelData || panelData.length === 0) return m.reply("Belum ada data panel di sistem.")

  const panelku = panelData.filter((v) => v.owner === senderKey)
  if (panelku.length === 0) return m.reply("Kamu belum memiliki panel. Silakan beli panel terlebih dahulu.")

  const args = (text || "").trim().split(/\s+/)
  const sub = (args[0] || "").toLowerCase()
  const sisaText = args.slice(1).join(" ")

  const [data, userID] = sisaText ? sisaText.split("|").map((v) => v.trim()) : ["", ""]

  if (!sub || !["username", "password", "server", "email"].includes(sub)) {
    return m.reply(`*⚙️ PANEL SETTING*

_Kelola pengaturan panel kamu_

*Subcommand :*
> *${prefix} username <data>* — Ubah username
> *${prefix} password <data>* — Ubah password
> *${prefix} server <data>* — Ubah nama server
> *${prefix} email <data>* — Ubah email

*Contoh :*
${prefix} username NewUsername
${prefix} password NewPassword123`)
  }

  if (!data) return m.reply(`Gunakan format yang benar \n\nContoh : \n${prefix} ${sub} New Data`)

  if (!userID && panelku.length > 1) {
    const list = panelku.map((v, i) => {
      const panelP = panelPrice.find((p) => p.title === v.serverName)
      const price = panelP ? toRupiah(panelP.price) : "-"
      return [`${prefix} ${sub} ${data}|${v.id}`, (i + 1).toString(), `Username: ${v.username} - ${v.serverName} \nHarga: Rp ${price}\nExpired: ${msToDuration(v.expired - Date.now())}`]
    })
    return conn.textList(m.chat, "Silakan pilih panel yang ingin di edit.", false, list, m)
  }

  const panelItem = userID ? panelku.find((v) => v.id == userID) : panelku[0]
  if (!panelItem) return m.reply("Panel tidak ditemukan.")
  if (!panelItem.email) panelItem.email = panelItem.username.toLowerCase() + "@ryhar.my.id"

  const getFirstName = (username) => (username.includes("User-") ? "User-" + username.split("-")[1].toUpperCase() : capitalize(username))

  switch (sub) {
    case "username": {
      const oldUsername = panelItem.username
      const changed = await panel.updateUser(panelItem.id, { email: panelItem.email, username: data, first_name: getFirstName(data), last_name: "Panel" })
      if (changed?.attributes?.username) {
        panelItem.username = changed.attributes.username
        return m.reply(`Username panel berhasil diubah dari *${oldUsername}* menjadi *${changed.attributes.username}*`)
      }
      return m.reply("Gagal mengubah username panel.")
    }

    case "email": {
      const oldEmail = panelItem.email
      const changed = await panel.updateUser(panelItem.id, { email: data, username: panelItem.username, first_name: getFirstName(panelItem.username), last_name: "Panel" })
      if (changed?.attributes?.email) {
        panelItem.email = changed.attributes.email
        return m.reply(`Email panel berhasil diubah dari *${oldEmail}* menjadi *${changed.attributes.email}*`)
      }
      return m.reply("Gagal mengubah email panel.")
    }

    case "password": {
      const changed = await panel.updateUser(panelItem.id, { email: panelItem.email, username: panelItem.username, first_name: getFirstName(panelItem.username), last_name: "Panel", password: data })
      if (changed?.attributes?.username) {
        panelItem.password = data
        return m.reply(`Password panel berhasil diubah menjadi *${data}*`)
      }
      return m.reply("Gagal mengubah password panel.")
    }

    case "server": {
      const oldServerName = panelItem.serverName
      const changed = await panel.updateServer(panelItem.serverId, { name: data, user: panelItem.id, description: "Server yang diperbarui oleh pengguna" })
      if (changed?.attributes?.name) {
        panelItem.serverName = changed.attributes.name
        return m.reply(`Nama server panel berhasil diubah dari *${oldServerName}* menjadi *${changed.attributes.name}*`)
      }
      return m.reply("Gagal mengubah nama server panel.")
    }
  }
}

handler.help = ["panelsetting"]
handler.tags = ["tools"]
handler.command = /^panelsetting$/i
handler.botUtama = true

export default handler
