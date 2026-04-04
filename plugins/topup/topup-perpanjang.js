import { toRupiah, msToDuration, capitalize, msToTime } from "../../lib/func.js"
import fs from "fs"

let panelPrice = []
try {
  panelPrice = JSON.parse(fs.readFileSync("./json/panelPrice.json", "utf-8"))
} catch (error) {
  console.error("Error loading panelPrice.json:", error)
  panelPrice = []
}

let sewaPrice = []
try {
  sewaPrice = JSON.parse(fs.readFileSync("./json/sewaPrice.json", "utf-8"))
} catch (error) {
  console.error("Error loading sewaPrice.json:", error)
  sewaPrice = []
}

let premiumPrice = []
try {
  premiumPrice = JSON.parse(fs.readFileSync("./json/premiumPrice.json", "utf-8"))
} catch (error) {
  console.error("Error loading premiumPrice.json:", error)
  premiumPrice = []
}

let handler = async (m, { conn, text, usedPrefix, senderKey, command, isMods }) => {
  const user = global.db.data.users[senderKey]
  const bot = global.db.data.bots
  const panelData = bot.panel
  const jadibot = bot.jadibot || {}

  const [type, data] = text.split("|").map((s) => s?.trim())

  switch (type.toLowerCase()) {
    case "sewa": {
      const chat = global.db.data.chats[m.chat]

      if (!m.isGroup) {
        return m.reply("Perintah ini hanya dapat digunakan dalam grup.")
      }

      if (sewaPrice.length === 0) {
        return m.reply("Gagal memuat daftar harga sewa. Hubungi admin.")
      }

      if (!chat) {
        return m.reply("Data grup tidak ditemukan. Hubungi admin.")
      }

      if (!data) {
        const timeLeft = chat.expired - Date.now()
        const expiredText = timeLeft > 0 ? msToDuration(timeLeft) : "-"

        const list = sewaPrice.map((v, i) => {
          return [`${usedPrefix}${command} sewa|${v.index}`, (i + 1).toString(), `Perpanjang Sewa ${v.durasi} Hari\nRp ${toRupiah(v.price)}`]
        })

        await conn.textList(m.chat, `Group ini akan expired dalam ${expiredText}\n\nSilakan pilih perpanjang sewa.`, false, list, m)
      } else {
        const sewa = sewaPrice.find((v) => v.index == data)

        if (!sewa) {
          return m.reply(`Paket sewa "${data}" tidak ditemukan.\n\nHubungi admin untuk informasi lebih lanjut.`)
        }

        const caption = [`Perpanjang Sewa ${sewa.durasi} Hari`, "", `Harga: Rp ${toRupiah(sewa.price)}`, "", "Silakan pilih metode pembayaran."].join("\n")

        await conn.textList(
          m.chat,
          caption,
          false,
          [
            [`${usedPrefix}pembayaran sewappj${sewa.durasi}|${m.chat}|${sewa.price}|Perpanjang Sewa ${sewa.durasi} hari|qris`, "1", "QRIS"],
            [`${usedPrefix}pembayaran sewappj${sewa.durasi}|${m.chat}|${sewa.price}|Perpanjang Sewa ${sewa.durasi} hari|deposit`, "2", "Deposit"],
          ],
          m,
        )
      }
      break
    }
    case "premium": {
      if (premiumPrice.length === 0) {
        return m.reply("Gagal memuat daftar harga premium. Hubungi admin.")
      }

      if (!user || !user.premium) {
        return m.reply("Anda belum memiliki premium.")
      }

      if (!data) {
        const timeLeft = user.premiumTime - Date.now()
        const expiredText = timeLeft > 0 ? msToDuration(timeLeft) : "EXPIRED"

        const list = premiumPrice.map((v, i) => {
          return [`${usedPrefix}${command} premium|${v.index}`, (i + 1).toString(), `Perpanjang Premium ${v.durasi} Hari\nRp ${toRupiah(v.price)}`]
        })

        await conn.textList(m.chat, `Premium Anda akan berakhir dalam ${expiredText}\n\nSilakan pilih perpanjang premium.`, false, list, m)
      } else {
        const premium = premiumPrice.find((v) => v.index == data)

        if (!premium) {
          return m.reply(`Paket premium "${data}" tidak ditemukan.\n\nHubungi admin untuk informasi lebih lanjut.`)
        }

        const caption = [`Perpanjang Premium ${premium.durasi} Hari`, "", `Harga: Rp ${toRupiah(premium.price)}`, "", "Silakan pilih metode pembayaran."].join("\n")

        await conn.textList(
          m.chat,
          caption,
          false,
          [
            [`${usedPrefix}pembayaran premiumppj${premium.durasi}|${senderKey}|${premium.price}|Perpanjang Premium ${premium.durasi} hari|qris`, "1", "QRIS"],
            [`${usedPrefix}pembayaran premiumppj${premium.durasi}|${senderKey}|${premium.price}|Perpanjang Premium ${premium.durasi} hari|deposit`, "2", "Deposit"],
          ],
          m,
        )
      }
      break
    }

    case "jadibot": {
      if (!bot.jadibot || Object.keys(bot.jadibot).length === 0) {
        return m.reply("Belum ada data jadibot di sistem.")
      }

      const [number, duration] = data ? data.split("-").map((s) => s?.trim()) : [null, null]
      const days = duration && !isNaN(duration) ? parseInt(duration) : null

      if (!number && !days) {
        const keys = Object.keys(jadibot).filter((v) => {
          return isMods || jadibot[v].owner === senderKey
        })

        if (keys.length === 0) {
          return conn.reply(m.chat, `Tidak ada sesi jadibot yang ${isMods ? "terdaftar" : "kamu miliki"}.\n\nGunakan:\n${usedPrefix}jadibot 62xxxxxxxxxx`, m)
        }

        if (keys.length > 1) {
          const list = await Promise.all(
            keys.map(async (v, i) => {
              const name = await conn.getName(v + "@s.whatsapp.net")
              const status = jadibot[v].aktif ? "Aktif" : "Tidak Aktif"
              const expired = jadibot[v].expiredAt ? msToTime(jadibot[v].expiredAt) : "Tidak terbatas"
              const isExpired = jadibot[v].expiredAt && Date.now() >= jadibot[v].expiredAt
              const expiredTag = isExpired ? " (Expired)" : ""

              return [`${usedPrefix}${command} jadibot|${v}`, (i + 1).toString(), `${name}\nNomor: ${v}\nStatus: ${status}\nExpired: ${expired}${expiredTag}`]
            }),
          )
          return await conn.textList(m.chat, "Pilih jadibot yang ingin diperpanjang:", false, list, m)
        }

        const num = keys[0]
        await conn.textInput(m.chat, `Nomor: ${num}\nLimit JB kamu: ${user.limitjb}\n\nSilakan balas pesan ini dengan jumlah hari yang ingin diperpanjang.\n\n_Catatan: Pastikan limit JB mencukupi._`, false, `${usedPrefix + command} jadibot|${num}-INPUT`, m)
      } else if (number && !days) {
        if (!isMods && jadibot[number] && jadibot[number].owner !== senderKey) {
          return conn.reply(m.chat, `Kamu bukan owner dari jadibot ${number}`, m)
        }

        if (!jadibot[number]) {
          return conn.reply(m.chat, `Jadibot dengan nomor ${number} tidak ditemukan.`, m)
        }

        await conn.textInput(m.chat, `Nomor: ${number}\n\nSilakan balas pesan ini dengan jumlah hari yang ingin diperpanjang.\n\n_Catatan: Pastikan limit JB mencukupi._`, false, `${usedPrefix + command} jadibot|${number}-INPUT`, m)
      } else if (number && days) {
        if (!jadibot[number]) {
          return conn.reply(m.chat, `Jadibot dengan nomor ${number} tidak ditemukan.`, m)
        }

        if (!isMods && jadibot[number].owner !== senderKey) {
          return conn.reply(m.chat, `Kamu bukan owner dari jadibot ${number}`, m)
        }

        if (!user.limitjb || user.limitjb < days) {
          return conn.reply(m.chat, `Limit jadibot tidak mencukupi.\n\nLimit kamu: ${user.limitjb || 0} JB\nDibutuhkan: ${days} JB\n\nBeli limit dengan:\n${usedPrefix}buylimitjb ${days}d`, m)
        }

        const currentExpiry = jadibot[number].expiredAt || 0
        const now = Date.now()
        const isExpired = currentExpiry && now >= currentExpiry

        const newExpiry = !currentExpiry || isExpired ? now + days * 86400000 : currentExpiry + days * 86400000

        const oldExpDate = currentExpiry ? msToTime(currentExpiry) : "Belum diset"
        const newExpDate = msToTime(newExpiry)

        user.limitjb -= days
        jadibot[number].expiredAt = newExpiry
        jadibot[number].lastExtendedAt = now
        jadibot[number].lastExtendedBy = senderKey
        if (isExpired) jadibot[number].aktif = false

        const msg = `Berhasil memperpanjang jadibot

Nomor: ${number}
Diperpanjang: ${days} hari
Limit terpakai: ${days} JB
Sisa limit: ${user.limitjb} JB

Masa aktif:
- Sebelumnya: ${oldExpDate}
- Sekarang: ${newExpDate}

${isExpired ? `Bot sebelumnya sudah expired.\nGunakan:\n${usedPrefix}reconnect ${number}` : "Bot masih aktif dan siap digunakan."}`

        await conn.reply(m.chat, msg, m)
      } else {
        return conn.reply(m.chat, "Tidak ada nomor yang dipilih.", m)
      }
      break
    }

    case "panel": {
      if (!panelData || panelData.length === 0) {
        return m.reply("Belum ada data panel di sistem.")
      }

      if (panelPrice.length === 0) {
        return m.reply("Gagal memuat daftar harga panel. Hubungi admin.")
      }

      if (data) {
        // data is serverId — find the server only in sender's accounts
        const myAccounts = panelData.filter((v) => v.owner === senderKey)
        let targetServer = null
        let targetAccount = null
        for (const acc of myAccounts) {
          const srv = (acc.servers || []).find((s) => s.serverId == data)
          if (srv) {
            targetServer = srv
            targetAccount = acc
            break
          }
        }

        if (!targetServer) return m.reply(`Server dengan ID "${data}" tidak ditemukan.`)

        const panelP = panelPrice.find((p) => p.title === targetServer.serverName)
        if (!panelP) return m.reply(`Paket "${targetServer.serverName}" tidak ditemukan.`)

        const caption = [`Perpanjang ${panelP.title}`, "", `Username: ${targetAccount.username}`, `Server: ${targetServer.serverName}`, `Harga: Rp ${toRupiah(panelP.price)}`, "", "Silakan pilih metode pembayaran."].join("\n")

        await conn.textList(
          m.chat,
          caption,
          false,
          [
            [`${usedPrefix}pembayaran panelppj${targetServer.serverId}|${senderKey}|${panelP.price}|Perpanjang ${panelP.title}|qris`, "1", "QRIS"],
            [`${usedPrefix}pembayaran panelppj${targetServer.serverId}|${senderKey}|${panelP.price}|Perpanjang ${panelP.title}|deposit`, "2", "Deposit"],
          ],
          m,
        )
      } else {
        // Show all servers owned by the user
        const myAccounts = panelData.filter((v) => v.owner === senderKey)
        if (!myAccounts.length) return m.reply("Anda belum memiliki panel.")

        const allServers = []
        for (const acc of myAccounts) {
          for (const srv of acc.servers || []) {
            allServers.push({ account: acc, server: srv })
          }
        }

        if (allServers.length === 0) return m.reply("Anda belum memiliki server.")

        const list = allServers.map((item, i) => {
          const panelP = panelPrice.find((p) => p.title === item.server.serverName)
          const price = panelP ? toRupiah(panelP.price) : "-"
          return [`${usedPrefix}${command} panel|${item.server.serverId}`, (i + 1).toString(), `Akun: ${item.account.username} - ${item.server.serverName}\nHarga: Rp ${price}\nExpired: ${msToDuration(item.server.expired - Date.now())}`]
        })
        return conn.textList(m.chat, "Silakan pilih server yang ingin diperpanjang.", false, list, m)
      }
      break
    }

    default: {
      const list = perpanjangan.map((v, i) => {
        return [`${usedPrefix}${command} ${v}`, (i + 1).toString(), `Perpanjang ${capitalize(v)}`]
      })
      return conn.textList(m.chat, "Silakan pilih perpanjangan.", false, list, m)
    }
  }
}

handler.help = ["perpanjang"]
handler.tags = ["topup", "main"]
handler.command = /^(perpanjang|renew|extend)$/i
handler.botUtama = true
export default handler

const perpanjangan = ["sewa", "premium", "jadibot", "panel"]
