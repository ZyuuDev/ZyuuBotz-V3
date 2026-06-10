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

const VALID_FIELDS = ["username", "password", "server", "email"]

let handler = async (m, { conn, text, command, usedPrefix, senderKey }) => {
  const bot = global.db.data.bots
  const allAccounts = bot.panel || []
  const prefix = usedPrefix + command

  if (!allAccounts || allAccounts.length === 0) return m.reply("Belum ada data panel di sistem.")

  const panelku = allAccounts.filter((v) => v.owner === senderKey)
  if (panelku.length === 0) return m.reply("Kamu belum memiliki panel. Silakan beli panel terlebih dahulu.")

  const rawText = (text || "").trim()
  const firstSpace = rawText.indexOf(" ")
  const sub = (firstSpace === -1 ? rawText : rawText.slice(0, firstSpace)).toLowerCase()
  const sisaText = firstSpace === -1 ? "" : rawText.slice(firstSpace + 1).trim()

  if (!sub || !VALID_FIELDS.includes(sub)) {
    const lists = [
      [`${prefix} username`, "1", "👤 Ubah Username\nGanti username panel kamu"],
      [`${prefix} password`, "2", "🔑 Ubah Password\nGanti password panel kamu"],
      [`${prefix} server`, "3", "🖥️ Ubah Nama Server\nGanti nama server panel kamu"],
      [`${prefix} email`, "4", "📧 Ubah Email\nGanti email panel kamu"],
    ]
    return conn.textList(m.chat, `*⚙️ PANEL SETTING*\n\n_Kelola pengaturan panel kamu_\n\n*Cara penggunaan:*\n> ${prefix} username <data>\n> ${prefix} server <nama server>\n\n_Contoh: ${prefix} username NewUsername_\n\n_Pilih menu di bawah:_`, false, lists, m)
  }

  const pipeIndex = sisaText.lastIndexOf("|")
  const data = pipeIndex === -1 ? sisaText : sisaText.slice(0, pipeIndex).trim()
  const targetID = pipeIndex === -1 ? "" : sisaText.slice(pipeIndex + 1).trim()

  if (!data) return m.reply(`Gunakan format yang benar \n\nContoh : \n${prefix} ${sub} New Data`)

  if (sub === "server") {
    // Server rename: need to select a specific server across all accounts
    const allServers = []
    for (const acc of panelku) {
      for (const srv of acc.servers || []) {
        allServers.push({ account: acc, server: srv })
      }
    }

    if (allServers.length === 0) return m.reply("Kamu belum memiliki server.")

    if (!targetID && allServers.length > 1) {
      const list = allServers.map((item, i) => {
        const panelP = panelPrice.find((p) => p.title === item.server.serverName)
        const price = panelP ? toRupiah(panelP.price) : "-"
        return [`${prefix} ${sub} ${data}|${item.server.serverId}`, (i + 1).toString(), `Akun: ${item.account.username} - ${item.server.serverName}\nHarga: Rp ${price}\nExpired: ${msToDuration(item.server.expired - Date.now())}`]
      })
      return conn.textList(m.chat, "Silakan pilih server yang ingin di edit.", false, list, m)
    }

    let targetServer = null
    let targetAccount = null
    if (targetID) {
      for (const item of allServers) {
        if (item.server.serverId == targetID) {
          targetServer = item.server
          targetAccount = item.account
          break
        }
      }
    } else {
      targetServer = allServers[0].server
      targetAccount = allServers[0].account
    }

    if (!targetServer) return m.reply("Server tidak ditemukan.")

    const oldServerName = targetServer.serverName
    const changed = await panel.updateServer(targetServer.serverId, { name: data, user: targetAccount.id, description: "Server yang diperbarui oleh pengguna" })
    if (changed?.attributes?.name) {
      targetServer.serverName = changed.attributes.name
      return m.reply(`Nama server panel berhasil diubah dari *${oldServerName}* menjadi *${changed.attributes.name}*`)
    }
    return m.reply("Gagal mengubah nama server panel.")
  }

  // Account-level fields: username, password, email
  if (!targetID && panelku.length > 1) {
    const list = panelku.map((acc, i) => {
      const serverCount = acc.servers.length
      return [`${prefix} ${sub} ${data}|${acc.id}`, (i + 1).toString(), `Username: ${acc.username} (${serverCount} server)`]
    })
    return conn.textList(m.chat, "Silakan pilih akun panel yang ingin di edit.", false, list, m)
  }

  const panelItem = targetID ? panelku.find((v) => v.id == targetID) : panelku[0]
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
  }
}

handler.help = ["panelsetting"]
handler.tags = ["tools"]
handler.command = /^panelsetting$/i
handler.botUtama = true
handler.disabled = !global.features.panel

export default handler
