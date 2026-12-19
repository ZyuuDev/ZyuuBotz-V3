import { plugins } from "../../lib/plugins.js"
import { promises } from "fs"
import { join } from "path"
import { xpRange } from "../../lib/levelling.js"
import moment from "moment-timezone"
import fs from "fs"
import { getAdReply, msToDuration, capitalize, toRupiah, wish } from "../../lib/func.js"

const defaultMenu = {
  before: `
*INFO USER*
▧ Name : %name
▧ Status : %status
▧ Limit : %limit
▧ Level : %level

*I N F O  C O M M A N D*
🅟 = Premium
🅛 = Limit

%readmore`.trimStart(),
  header: "❏┄┅━┅┄〈 〘 *%category* 〙\n│",
  body: "┊▧ %cmd %islimit %isPremium",
  footer: "│\n┗━═┅═━━┅┄๑\n",
  after: "",
}
let handler = async (m, { user, senderKey, conn, usedPrefix, command, __dirname, isOwner, isMods, isPrems, args }) => {
  try {
    await conn.loading?.(m, conn)
    let tags
    let teks = `${args[0]}`.toLowerCase()
    let arrayMenu = ["all", "main", "topup", "ai", "game", "film", "rpg", "xp", "sticker", "kerang", "quotes", "fun", "anime", "group", "premium", "stalking", "nsfw", "internet", "genshin", "news", "downloader", "search", "tools", "primbon", "nulis", "audio", "maker", "database", "quran", "owner", "mods", "info", "sound"]
    if (!arrayMenu.includes(teks)) teks = "404"
    if (teks == "all")
      tags = {
        main: "Main",
        topup: "Top Up",
        ai: "AI",
        game: "Game",
        film: "Film",
        rpg: "RPG Games",
        xp: "Exp & Limit",
        sticker: "Sticker",
        kerang: "Kerang Ajaib",
        quotes: "Quotes",
        fun: "Fun",
        anime: "Anime & Manga",
        group: "Group & Admin",
        store: "Store",
        premium: "Premium",
        stalking: "Stalking",
        nsfw: "Nsfw",
        internet: "Internet",
        genshin: "Genshin",
        news: "News",
        downloader: "Downloader",
        search: "Searching",
        tools: "Tools",
        primbon: "Primbon",
        nulis: "MagerNulis & Logo",
        audio: "Audio Editing",
        maker: "Maker",
        database: "Database",
        quran: "Al Quran",
        owner: "Owner",
        mods: "Moderator",
        info: "Info",
        sound: "Sound",
      }
    if (teks == "main")
      tags = {
        main: "Main",
      }
    if (teks == "topup")
      tags = {
        topup: "Top Up",
      }
    if (teks == "ai")
      tags = {
        ai: "AI",
      }
    if (teks == "game")
      tags = {
        game: "Game",
      }
    if (teks == "film")
      tags = {
        film: "Film",
      }
    if (teks == "rpg")
      tags = {
        rpg: "RPG Games",
      }
    if (teks == "xp")
      tags = {
        xp: "Exp & Limit",
      }
    if (teks == "sticker")
      tags = {
        sticker: "Sticker",
      }
    if (teks == "kerang")
      tags = {
        kerang: "kerang Ajaib",
      }
    if (teks == "quotes")
      tags = {
        quotes: "Quotes",
      }
    if (teks == "fun")
      tags = {
        fun: "Fun",
      }
    if (teks == "anime")
      tags = {
        anime: "Anime & Manga",
      }
    if (teks == "group")
      tags = {
        group: "Group & Admin",
      }
    if (teks == "store")
      tags = {
        store: "Store",
      }
    if (teks == "premium")
      tags = {
        premium: "Premium",
      }
    if (teks == "stalking")
      tags = {
        stalking: "Stalking",
      }
    if (teks == "nsfw")
      tags = {
        nsfw: "Nsfw",
      }
    if (teks == "internet")
      tags = {
        internet: "Internet",
      }
    if (teks == "genshin")
      tags = {
        genshin: "Genshin",
      }
    if (teks == "news")
      tags = {
        news: "News",
      }
    if (teks == "downloader")
      tags = {
        downloader: "Downloader",
      }
    if (teks == "search")
      tags = {
        search: "Searching",
      }
    if (teks == "tools")
      tags = {
        tools: "Tools",
      }
    if (teks == "primbon")
      tags = {
        primbon: "Primbon",
      }
    if (teks == "nulis")
      tags = {
        nulis: "MagerNulis & Logo",
      }
    if (teks == "audio")
      tags = {
        audio: "Audio Maker",
      }
    if (teks == "maker")
      tags = {
        maker: "Maker",
      }
    if (teks == "database")
      tags = {
        database: "Database",
      }
    if (teks == "quran")
      tags = {
        quran: "Al Quran",
      }
    if (teks == "owner")
      tags = {
        owner: "Owner",
      }
    if (teks == "mods")
      tags = {
        mods: "Moderator",
      }
    if (teks == "info")
      tags = {
        info: "Info",
      }
    if (teks == "sound")
      tags = {
        sound: "Sound",
      }
    let wib = moment.tz(process.env.TIMEZONE).format("HH:mm:ss")
    let _package = {}
    try {
      const pkgPath = join(__dirname, "../package.json")
      if (fs.existsSync(pkgPath)) {
        _package = JSON.parse(fs.readFileSync(pkgPath, "utf-8"))
      }
    } catch {}

    let { min, xp, max } = xpRange(user.level, global.multiplier)
    let tag = `@${senderKey.split("@")[0]}`
    let limit = isPrems ? "Unlimited" : toRupiah(user.limit)
    let name = await conn.getName(senderKey)
    let status = isMods ? "Developer" : isOwner ? "Owner" : isPrems ? "Premium User" : user.level > 1000 ? "Elite User" : "Free User"
    let d = new Date(new Date() + 3600000)
    let locale = "id"
    let weton = ["Pahing", "Pon", "Wage", "Kliwon", "Legi"][Math.floor(d / 84600000) % 5]
    let week = d.toLocaleDateString(locale, {
      weekday: "long",
    })
    let date = d.toLocaleDateString(locale, {
      day: "numeric",
      month: "long",
      year: "numeric",
    })
    let dateIslamic = Intl.DateTimeFormat(locale + "-TN-u-ca-islamic", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(d)
    let time = d.toLocaleTimeString(locale, {
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
    })
    let _uptime = process.uptime() * 1000
    let _muptime
    if (process.send) {
      process.send("uptime")
      _muptime =
        (await new Promise((resolve) => {
          process.once("message", resolve)
          setTimeout(resolve, 1000)
        })) * 1000
    }
    const users = global.db?.data?.users || {}
    let member = Object.keys(users)
      .filter((v) => typeof users[v]?.commandTotal != "undefined" && v != conn?.user?.jid)
      .sort((a, b) => {
        const totalA = users[a]?.command || 0
        const totalB = users[b]?.command || 0
        return totalB - totalA
      })
    let commandToday = 0
    for (let number of member) {
      commandToday += users[number]?.command || 0
    }
    let totalf = Object.values(plugins).filter((v) => v.help && v.tags).length
    let muptime = msToDuration(_muptime)
    let uptime = msToDuration(_uptime)
    let totalreg = Object.keys(users).length
    let rtotalreg = Object.values(users).filter((user) => user?.registered == true).length
    let listRate = Object.values(global.db?.data?.bots?.rating || {}).map((v) => v.rate)
    let averageRating = listRate.length ? listRate.reduce((sum, rating) => sum + rating, 0) / listRate.length : 0

    let dbSize = 0
    const resolvedDbPath = global.dbPath || (global.tenantId ? join("data", "tenants", global.tenantId, "database.json") : "./database.json")
    try {
      if (fs.existsSync(resolvedDbPath)) {
        dbSize = fs.statSync(resolvedDbPath).size
      } else if (global.db?.data) {
        dbSize = Buffer.byteLength(JSON.stringify(global.db.data))
      }
    } catch {
      if (global.db?.data) {
        dbSize = Buffer.byteLength(JSON.stringify(global.db.data))
      }
    }

    let listCmd = `
${wish()}, ${name}
Perkenalkan, saya adalah ${conn.user.name}. Silakan lihat daftar menu di bawah ini untuk mengetahui berbagai fitur yang dapat saya lakukan.

*INFO BOT*
▧ Name : ${conn.user.name}
▧ Database : ${global.config.mongoDBV2 ? "MongoDB" : `Local ( ${bytesToMB(dbSize)} MB )`}
▧ Total Fitur : ${totalf}
▧ Command Today : ${commandToday}
▧ Rating Bot : ${averageRating.toFixed(2)}/5.00 ( ${listRate.length} Users )
`.trimStart()

    let lists = arrayMenu.map((v, i) => {
      return [`${usedPrefix + command} ${v}`, (i + 1).toString(), `Menu ${capitalize(v)} \nUntuk Membuka Menu ${capitalize(v)}`]
    })
    let hwaifu = {}
    try {
      if (fs.existsSync("./json/hwaifu.json")) {
        hwaifu = JSON.parse(fs.readFileSync("./json/hwaifu.json", "utf-8"))
      }
    } catch {}
    if (teks == "404") {
      const thumbBuf = fs.existsSync("./media/thumbnail.jpg") ? fs.readFileSync("./media/thumbnail.jpg") : Buffer.alloc(0)
      const contextInfo = await getAdReply(conn, wish() + " " + name, global.config.watermark, thumbBuf, null, null)
      await conn.textList(m.chat, listCmd, false, lists, m, {
        ...contextInfo,
      })
      return
    }
    let help = Object.values(plugins)
      .filter((plugin) => !plugin.disabled)
      .map((plugin) => {
        return {
          help: Array.isArray(plugin.tags) ? plugin.help : [plugin.help],
          tags: Array.isArray(plugin.tags) ? plugin.tags : [plugin.tags],
          prefix: "customPrefix" in plugin,
          limit: plugin.limit,
          premium: plugin.premium,
          enabled: !plugin.disabled,
        }
      })
    let groups = {}
    for (let tag in tags) {
      groups[tag] = []
      for (let plugin of help) if (plugin.tags && plugin.tags.includes(tag)) if (plugin.help) groups[tag].push(plugin)
    }
    conn.menu = conn.menu ? conn.menu : {}
    let before = conn.menu.before || defaultMenu.before
    let header = conn.menu.header || defaultMenu.header
    let body = conn.menu.body || defaultMenu.body
    let footer = conn.menu.footer || defaultMenu.footer
    let isSelf = conn.user?.jid && global.conn?.user?.jid && conn.user.jid == global.conn.user.jid
    let poweredBy = isSelf ? "" : (global.conn?.user?.jid ? `Powered by https://wa.me/${global.conn.user.jid.split`@`[0]}` : "")
    let after = conn.menu.after || (poweredBy + defaultMenu.after)
    let _text = [
      before,
      ...Object.keys(tags).map((tag) => {
        return (
          header.replace(/%category/g, tags[tag]) +
          "\n" +
          [
            ...help
              .filter((menu) => menu.tags && menu.tags.includes(tag) && menu.help)
              .map((menu) => {
                return menu.help
                  .map((help) => {
                    return body
                      .replace(/%cmd/g, menu.prefix ? help : "%p" + help)
                      .replace(/%islimit/g, menu.limit ? "🅛" : "")
                      .replace(/%isPremium/g, menu.premium ? "🅟" : "")
                      .trim()
                  })
                  .join("\n")
              }),
            footer,
          ].join("\n")
        )
      }),
      after,
    ].join("\n")
    let text = typeof conn.menu == "string" ? conn.menu : typeof conn.menu == "object" ? _text : ""
    let replace = {
      "%": "%",
      p: usedPrefix,
      uptime,
      muptime,
      me: await conn.getName(conn.user.jid),
      npmname: _package.name,
      npmdesc: _package.description,
      version: _package.version,
      exp: toRupiah(user.exp - min),
      maxexp: toRupiah(xp),
      totalexp: toRupiah(user.exp),
      xp4levelup: toRupiah(max - user.exp),
      github: _package.homepage ? _package.homepage.url || _package.homepage : "[unknown github url]",
      level: toRupiah(user.level),
      limit,
      name,
      weton,
      week,
      date,
      dateIslamic,
      time,
      totalreg: toRupiah(totalreg),
      rtotalreg: toRupiah(rtotalreg),
      role: user.role,
      tag,
      status,
      wib,
      readmore: readMore,
    }
    text = text.replace(new RegExp(`%(${Object.keys(replace).sort((a, b) => b.length - a.length).join`|`})`, "g"), (_, name) => "" + replace[name])

    //await conn.sendFile(m.chat, fs.readFileSync('./media/thumbnail.jpg'), null, text.trim(), m)
    const thumbBuf = fs.existsSync("./media/thumbnail.jpg") ? fs.readFileSync("./media/thumbnail.jpg") : Buffer.alloc(0)
    await conn.adReply(m.chat, text.trim(), wish() + " " + name, "", thumbBuf, global.config.website, m)
  } finally {
    await conn.loading?.(m, conn, true)
  }
}
handler.help = ["menu"]
handler.tags = ["main"]
handler.command = /^(menu)$/i
export default handler

const more = String.fromCharCode(8206)
const readMore = more.repeat(4001)

function bytesToMB(bytes) {
  return (bytes / 1048576).toFixed(2)
}
