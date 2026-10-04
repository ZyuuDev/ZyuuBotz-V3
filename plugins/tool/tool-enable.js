let handler = async (m, { senderKey, conn, usedPrefix, command, args, isOwner, isAdmin, isMods, isPrems }) => {
  let isEnable = /true|enable|(turn)?on|1/i.test(command)
  let chat = global.db.data.chats[m.chat]
  let user = global.db.data.users[senderKey]
  let bot = global.db.data.settings[conn.user.jid] || {}
  if (!isOwner && m.chat.endsWith("@s.whatsapp.net")) return global.dfail("group", m, conn)
  let name = await conn.getName(senderKey)
  let type = (args[0] || "").toLowerCase()
  let isAll = false,
    isUser = false
  switch (type) {
    case "welcome":
      if (m.isGroup) {
        if (!(isAdmin || isOwner)) {
          global.dfail("admin", m, conn)
          return
        }
        chat.welcome = isEnable
      } else return global.dfail("group", m, conn)
      break
    case "notifadzan":
      if (m.isGroup) {
        if (!(isAdmin || isOwner)) {
          global.dfail("admin", m, conn)
          return
        }
        chat.notifAdzan = isEnable
      } else return global.dfail("group", m, conn)
      break
    case "antibot":
      if (m.isGroup) {
        if (!(isAdmin || isOwner)) {
          global.dfail("admin", m, conn)
          return
        }
        chat.antiBot = isEnable
      } else return global.dfail("group", m, conn)
      break
    case "otakunews":
      if (m.isGroup) {
        if (!(isAdmin || isOwner)) {
          global.dfail("admin", m, conn)
          return
        }
        chat.otakuNews = isEnable
      } else return global.dfail("group", m, conn)
      break
    case "komikunews":
      if (m.isGroup) {
        if (!(isAdmin || isOwner)) {
          global.dfail("admin", m, conn)
          return
        }
        chat.komikuNews = isEnable
      } else return global.dfail("group", m, conn)
      break
    case "antiimage":
      if (m.isGroup) {
        if (!(isAdmin || isOwner)) {
          global.dfail("admin", m, conn)
          return
        }
        chat.antiImage = isEnable
      } else return global.dfail("group", m, conn)
      break
    case "notifgempa":
      if (m.isGroup) {
        if (!(isAdmin || isOwner)) {
          global.dfail("admin", m, conn)
          return
        }
        chat.notifgempa = isEnable
      } else return global.dfail("group", m, conn)
      break
    case "adminonly":
      if (m.isGroup) {
        if (!(isAdmin || isOwner)) {
          global.dfail("admin", m, conn)
          return
        }
        chat.adminOnly = isEnable
      } else return global.dfail("group", m, conn)
      break
    case "antitagsw":
      if (m.isGroup) {
        if (!(isAdmin || isOwner)) {
          global.dfail("admin", m, conn)
          return
        }
        chat.antiTagSW = isEnable
      } else return global.dfail("group", m, conn)
      break
    case "anticustomtext":
      if (m.isGroup) {
        if (!(isAdmin || isOwner)) {
          global.dfail("admin", m, conn)
          return
        }
        chat.antiCustomText = isEnable
      } else return global.dfail("group", m, conn)
      break
    case "autodownload":
      if (m.isGroup) {
        if (!(isAdmin || isOwner)) {
          global.dfail("admin", m, conn)
          return
        }
        chat.autodownload = isEnable
      } else {
        if (!isPrems) {
          global.dfail("premium", m, conn)
          return
        }
        user.autodownload = isEnable
      }
      break
    case "autolevelup":
      if (m.isGroup) {
        if (!(isAdmin || isOwner)) {
          global.dfail("admin", m, conn)
          return
        }
        chat.autolevelup = isEnable
      } else {
        if (!isPrems) {
          global.dfail("premium", m, conn)
          return
        }
        user.autolevelup = isEnable
      }
      break
    case "detect":
      if (m.isGroup) {
        if (!(isAdmin || isOwner)) {
          global.dfail("admin", m, conn)
          return
        }
        chat.detect = isEnable
      } else return global.dfail("group", m, conn)
      break
    case "antiviewonce":
      if (m.isGroup) {
        if (!(isAdmin || isOwner)) {
          global.dfail("admin", m, conn)
          return
        }
        chat.viewonce = isEnable
      } else return global.dfail("group", m, conn)
      break
    case "antivn":
      if (m.isGroup) {
        if (!(isAdmin || isOwner)) {
          global.dfail("admin", m, conn)
          return
        }
        chat.antiVn = isEnable
      } else return global.dfail("group", m, conn)
      break
    case "antidelete":
      if (m.isGroup) {
        if (!(isAdmin || isOwner)) {
          global.dfail("admin", m, conn)
          return
        }
        chat.antidelete = isEnable
      } else return global.dfail("group", m, conn)
      break
    case "text":
      if (m.isGroup) {
        if (!(isAdmin || isOwner)) {
          global.dfail("admin", m, conn)
          return
        }
        chat.teks = isEnable
      } else return global.dfail("group", m, conn)
      break
    case "antilink":
      if (m.isGroup) {
        if (!(isAdmin || isOwner)) {
          global.dfail("admin", m, conn)
          return
        }
        chat.antiLinks = isEnable
      } else return global.dfail("group", m, conn)
      break
    case "antilinkgc":
      if (m.isGroup) {
        if (!(isAdmin || isOwner)) {
          global.dfail("admin", m, conn)
          return
        }
        chat.antiLinkGc = isEnable
      } else return global.dfail("group", m, conn)
      break
    case "antilinkwa":
      if (m.isGroup) {
        if (!(isAdmin || isOwner)) {
          global.dfail("admin", m, conn)
          return
        }
        chat.antiLinkWa = isEnable
      } else return global.dfail("group", m, conn)
      break
    case "nsfw":
      if (m.isGroup) {
        if (!(isAdmin || isOwner)) {
          global.dfail("admin", m, conn)
          return
        }
        chat.nsfw = isEnable
      } else return global.dfail("group", m, conn)
      break
    case "rpg":
      if (m.isGroup) {
        if (!(isAdmin || isOwner)) {
          global.dfail("admin", m, conn)
          return
        }
        chat.rpg = isEnable
      } else return global.dfail("group", m, conn)
      break
    case "antivirtex":
      if (m.isGroup) {
        if (!(isAdmin || isOwner)) {
          global.dfail("admin", m, conn)
          return
        }
        chat.antiVirtex = isEnable
      } else return global.dfail("group", m, conn)
      break
    case "composing":
      isAll = true
      if (!isMods) {
        global.dfail("mods", m, conn)
        return
      }
      bot.composing = isEnable
      break
    case "smlcap":
      isAll = true
      if (!isMods) {
        global.dfail("mods", m, conn)
        return
      }
      bot.smlcap = isEnable
      break
    case "adreply":
      isAll = true
      if (!isOwner) {
        global.dfail("owner", m, conn)
        return
      }
      bot.adReply = isEnable
      break
    case "adreply2":
      isAll = true
      if (!isOwner) {
        global.dfail("owner", m, conn)
        return
      }
      bot.adreply2 = isEnable
      break
    case "loading":
      isAll = true
      if (!isOwner) {
        global.dfail("owner", m, conn)
        return
      }
      bot.loading = isEnable
      break
    case "textloading":
      isAll = true
      if (!isOwner) {
        global.dfail("owner", m, conn)
        return
      }
      bot.loadingText = isEnable
      break
    case "allnsfw":
      isAll = true
      if (!isOwner) {
        global.dfail("owner", m, conn)
        return
      }
      bot.nsfw = isEnable
      break
    case "allrpg":
      isAll = true
      if (!isOwner) {
        global.dfail("owner", m, conn)
        return
      }
      bot.rpg = isEnable
      break
    case "allgame":
      isAll = true
      if (!isOwner) {
        global.dfail("owner", m, conn)
        return
      }
      bot.game = isEnable
      break
    case "noerror":
      isAll = true
      if (!isOwner) {
        global.dfail("owner", m, conn)
        return
      }
      bot.noerror = isEnable
      break
    case "antisticker":
      if (m.isGroup) {
        if (!(isAdmin || isOwner)) {
          global.dfail("admin", m, conn)
          return
        }
      } else return global.dfail("group", m, conn)
      chat.antiSticker = isEnable
      break
    case "antibadword":
      if (m.isGroup) {
        if (!(isAdmin || isOwner)) {
          global.dfail("admin", m, conn)
          return
        }
        chat.antiBadword = isEnable
      } else return global.dfail("group", m, conn)
      break
    case "antitoxic":
      if (m.isGroup) {
        if (!(isAdmin || isOwner)) {
          global.dfail("admin", m, conn)
          return
        }
        chat.antiToxic = isEnable
      } else return global.dfail("group", m, conn)
      break
    case "restrict":
      if (m.isGroup) {
        if (!(isAdmin || isOwner)) {
          global.dfail("admin", m, conn)
          return
        }
        chat.pembatasan = isEnable
      } else return global.dfail("group", m, conn)
      break
    case "game":
      if (m.isGroup) {
        if (!(isAdmin || isOwner)) {
          global.dfail("admin", m, conn)
          return
        }
        chat.game = isEnable
      } else return global.dfail("group", m, conn)
      break
    case "anticall":
      isAll = true
      if (m.isGroup) {
        if (!(isAdmin || isOwner)) {
          global.dfail("admin", m, conn)
          return
        }
      }
      bot.anticall = isEnable
      break
    case "whitelistmycontacts":
      isAll = true
      if (!isOwner) {
        global.dfail("owner", m, conn)
        return
      }
      conn.callWhitelistMode = isEnable
      break
    case "autocleartmp":
      isAll = true
      if (!isOwner) {
        global.dfail("owner", m, conn)
        return
      }
      bot.cleartmp = isEnable
      break
    case "button":
      isAll = true
      if (!isOwner) {
        global.dfail("owner", m, conn)
        return
      }
      bot.button = isEnable
      break
    case "autorestock":
      isAll = true
      if (!isOwner) {
        global.dfail("owner", m, conn)
        return
      }
      bot.autoRestock = isEnable
      if (global.db?.data?.bots) global.db.data.bots.autoRestock = isEnable
      break
    case "autoread":
      isAll = true
      if (!isMods) {
        global.dfail("mods", m, conn)
        return
      }
      bot.autoread = isEnable
      break
    case "noprint":
      isAll = true
      if (!isMods) {
        global.dfail("mods", m, conn)
        return
      }
      global.opts["noprint"] = isEnable
      break
    case "pconly":
      isAll = true
      if (!isMods) {
        global.dfail("mods", m, conn)
        return
      }
      global.opts["pconly"] = isEnable
      break
    case "gconly":
      isAll = true
      if (!isMods) {
        global.dfail("mods", m, conn)
        return
      }
      global.opts["gconly"] = isEnable
      break
    case "swonly":
      isAll = true
      if (!isMods) {
        global.dfail("mods", m, conn)
        return
      }
      global.opts["swonly"] = isEnable
      break
    default: {
      const prefix = usedPrefix + command
      const adminOptions =
        !isOwner || m.chat.endsWith("@g.us")
          ? [
              ["adminonly", chat.adminOnly, "Admin Only\nHanya admin yang bisa menggunakan bot"],
              ["antilink", chat.antiLinks, "Anti Link\nHapus pesan yang mengandung link"],
              ["antitagsw", chat.antiTagSW, "Anti Tag SW\nCegah tag status WhatsApp"],
              ["antivn", chat.antiVn, "Anti VN\nHapus voice note"],
              ["antilinkgc", chat.antiLinkGc, "Anti Link GC\nHapus link grup lain"],
              ["antilinkwa", chat.antiLinkWa, "Anti Link WA\nHapus link WhatsApp"],
              ["antitoxic", chat.antiToxic, "Anti Toxic\nFilter kata toxic"],
              ["antibadword", chat.antiBadword, "Anti Badword\nFilter kata kasar"],
              ["antidelete", chat.antidelete, "Anti Delete\nDeteksi pesan yang dihapus"],
              ["antisticker", chat.antiSticker, "Anti Sticker\nHapus sticker"],
              ["antiimage", chat.antiImage, "Anti Image\nHapus gambar"],
              ["anticustomtext", chat.antiCustomText, "Anti Custom Text\nFilter teks kustom"],
              ["restrict", chat.pembatasan, "Restrict\nPembatasan fitur"],
              ["game", chat.game, "Game\nAktifkan fitur game"],
              ["rpg", chat.rpg, "RPG\nAktifkan fitur RPG"],
              ["nsfw", chat.nsfw, "NSFW\nAktifkan konten NSFW"],
              ["welcome", chat.welcome, "Welcome\nPesan sambutan member"],
              ["autolevelup", chat.autolevelup, "Auto Level Up\nNotifikasi level up otomatis"],
              ["autodownload", chat.autodownload, "Auto Download\nDownload otomatis dari link"],
              ["notifgempa", chat.notifgempa, "Notif Gempa\nNotifikasi gempa bumi"],
              ["notifadzan", chat.notifAdzan, "Notif Adzan\nNotifikasi waktu adzan"],
            ]
          : []

      const ownerOptions = isOwner
        ? [
            ["autoread", bot.autoread, "Auto Read\nBaca pesan otomatis"],
            ["composing", bot.composing, "Composing\nTampilkan sedang mengetik"],
            ["anticall", bot.anticall, "Anti Call\nTolak panggilan otomatis"],
            ["adreply", bot.adReply, "Ad Reply\nBalasan dengan iklan"],
            ["adreply2", bot.adreply2, "Ad Reply 2\nBalasan tanpa external adReply (sendFile)"],
            ["noerror", bot.noerror, "No Error\nSembunyikan error"],
            ["allrpg", bot.rpg, "All RPG\nAktifkan RPG global"],
            ["allnsfw", bot.nsfw, "All NSFW\nAktifkan NSFW global"],
            ["allgame", bot.game, "All Game\nAktifkan game global"],
            ["loading", bot.loading, "Loading\nTampilkan loading indicator"],
            ["textloading", bot.loadingText, "Text Loading\nTampilkan teks loading"],
            ["smlcap", bot.smlcap, "Smlcap\nUbah teks menjadi small caps"],
            ["button", bot.button, "Button\nAktifkan fitur button"],
            ["autorestock", global.db?.data?.bots?.autoRestock ?? true, "Auto Restock\nRestock toko RPG otomatis jam 12 malam"],
          ]
        : []

      const allOptions = [...adminOptions, ...ownerOptions]
      const list = allOptions.map((opt, i) => {
        const [key, status, title] = opt
        const toggleCmd = status ? `${usedPrefix}disable ${key}` : `${usedPrefix}enable ${key}`
        return [toggleCmd, (i + 1).toString(), `${status ? "🟢" : "🔴"} ${title}`]
      })

      const statusCaption = `⚙️ *Pengaturan ${isEnable ? "Enable" : "Disable"}*\n\nPilih fitur yang ingin kamu ${isEnable ? "aktifkan" : "nonaktifkan"}.\n🟢 = Aktif | 🔴 = Nonaktif\n\n_Tap untuk toggle on/off_`
      return conn.textList(m.chat, statusCaption, false, list, m)
    }
  }
  await m.reply(`${type} berhasil ${isEnable ? "dinyalakan" : "dimatikan"} untuk ${isAll ? "bot ini" : "chat ini"} !`)
}
handler.help = ["enable", "disable"]
handler.tags = ["tools"]
handler.command = /^((en|dis)able|(turn)?o(n|ff))$/i

export default handler
