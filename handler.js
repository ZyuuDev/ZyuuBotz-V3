import { smsg } from "./lib/simple.js"
import { format } from "util"
import { fileURLToPath } from "url"
import path, { join } from "path"
import { unwatchFile, watchFile } from "fs"
import fs from "fs"
import Helper from "./lib/helper.js"
import canvafy from "canvafy"
import { plugins } from "./lib/plugins.js"
import { getAdReply, findAsync, ensureDefaults, isNumber, delay } from "./lib/func.js"
import { checkUser } from "./lib/checkUser.js"
import uploadFile from "./lib/uploadFile.js"
import { isPlatformAdmin, isPlatformOwner, isTenantAdmin } from "./lib/security.js"
import { USER_DEFAULTS, NEW_USER_OVERRIDES, CHAT_DEFAULTS, NEW_CHAT_OVERRIDES, MEMBER_DEFAULTS, SETTINGS_DEFAULTS, BOT_DEFAULTS, NEW_BOT_DEFAULTS, cachedSahamJson, cachedCryptoJson, cachedStockJson, cachedRumahJson } from "./lib/schema.js"

const printMessage = (await import("./lib/print.js")).default

const DENIED_IMG = fs.readFileSync("./media/denied.jpg")
const THUMBNAIL_IMG = fs.readFileSync("./media/thumbnail.jpg")

export async function handler(chatUpdate) {
  this.msgqueque = this.msgqueque || []
  if (!chatUpdate) return

  this.pushMessage(chatUpdate.messages).catch(console.error)

  let m = chatUpdate.messages[chatUpdate.messages.length - 1]

  if (!m) return
  if (global.db.data == null) await global.loadDatabase()
  try {
    m = smsg(this, m) || m
    if (!m) return

    let senderKey = await checkUser(this, m.sender)

    m.exp = 0
    m.limit = false
    m.energy = false

    try {
      let user = global.db.data.users[senderKey]
      if (senderKey.endsWith("@s.whatsapp.net") || senderKey.endsWith("@lid")) {
        if (typeof user !== "object") global.db.data.users[senderKey] = {}
        if (user) {
          ensureDefaults(user, { ...USER_DEFAULTS, name: m.name, created: Date.now() })
        } else {
          global.db.data.users[senderKey] = { ...USER_DEFAULTS, ...NEW_USER_OVERRIDES, name: m.name, created: Date.now() }
        }
      }

      let chat = global.db.data.chats[m.chat]
      if (m.chat.endsWith("@g.us")) {
        if (typeof chat !== "object") global.db.data.chats[m.chat] = {}
        if (chat) {
          ensureDefaults(chat, CHAT_DEFAULTS)
        } else {
          global.db.data.chats[m.chat] = { ...CHAT_DEFAULTS, ...NEW_CHAT_OVERRIDES }
        }

        let member = global.db.data.chats[m.chat].member[senderKey]
        if (typeof member !== "object") global.db.data.chats[m.chat].member[senderKey] = {}
        if (member) {
          ensureDefaults(member, MEMBER_DEFAULTS)
        } else {
          global.db.data.chats[m.chat].member[senderKey] = { ...MEMBER_DEFAULTS }
        }
      }

      let settings = global.db.data.settings[this.user.jid]
      if (typeof settings !== "object") global.db.data.settings[this.user.jid] = {}
      if (settings) {
        ensureDefaults(settings, SETTINGS_DEFAULTS)
      } else {
        global.db.data.settings[this.user.jid] = { ...SETTINGS_DEFAULTS }
      }

      let bot = global.db.data.bots
      if (typeof bot !== "object") global.db.data.bots = {}
      if (bot) {
        ensureDefaults(bot, BOT_DEFAULTS)

        if (!("saham" in bot)) bot.saham = cachedSahamJson
        if ("saham" in bot) {
          Object.entries(cachedSahamJson.item).forEach(([key, value]) => {
            if (bot.saham.item[key] === undefined) bot.saham.item[key] = value
            Object.entries(value).forEach(([key2, value2]) => {
              if (bot.saham.item[key][key2] === undefined) bot.saham.item[key][key2] = value2
            })
          })
        }

        if (!("invest" in bot)) bot.invest = cachedCryptoJson
        if ("invest" in bot) {
          Object.entries(cachedCryptoJson.item).forEach(([key, value]) => {
            if (bot.invest.item[key] === undefined) bot.invest.item[key] = value
            Object.entries(value).forEach(([key2, value2]) => {
              if (bot.invest.item[key][key2] === undefined) bot.invest.item[key][key2] = value2
            })
          })
        }

        if (!("stock" in bot)) bot.stock = cachedStockJson
        if ("stock" in bot) {
          Object.entries(cachedStockJson).forEach(([key, value]) => {
            if (bot.stock[key] === undefined) bot.stock[key] = value
          })
        }

        if (!("rumah" in bot)) bot.rumah = cachedRumahJson
        if ("rumah" in bot) {
          Object.entries(cachedRumahJson).forEach(([key, value]) => {
            if (bot.rumah[key] === undefined) bot.rumah[key] = value
          })
        }
      } else {
        global.db.data.bots = { ...NEW_BOT_DEFAULTS }
      }
    } catch (e) {
      console.error(e)
    }

    const isPlatformDev = isPlatformAdmin(senderKey, global.config)
    const isPlatformOwn = isPlatformOwner(senderKey, global.config)
    const isTenantOwn = isTenantAdmin(senderKey, m, global.config)

    const isMods = isPlatformDev
    const isOwner = isTenantOwn

    const isPrems = isOwner || Date.now() < (global.db.data.users[senderKey] || { premiumTime: 0 }).premiumTime

    if (opts["queque"] && m.text && !(isMods || isPrems)) {
      let queque = this.msgqueque,
        time = 1000 * 5
      const previousID = queque[queque.length - 1]
      queque.push(m.id || m.key.id)
      const waitForPrevious = () => {
        if (queque.indexOf(previousID) === -1) return
        setTimeout(waitForPrevious, time)
      }
      setTimeout(waitForPrevious, time)
    }

    let usedPrefix
    let _user = global.db.data && global.db.data.users && global.db.data.users[senderKey]

    const groupMetadata = m.isGroup ? (this.chats[m.chat] || {}).metadata || (await this.groupMetadata(m.chat).catch(() => null)) || {} : {}
    const participants = groupMetadata.participants || []

    const user = (m.isGroup
      ? await findAsync(participants, async (u) => {
          const idJid = u.phoneNumber || (await checkUser(this, u.id))
          return idJid === senderKey
        })
      : null) || { admin: null }

    const bot = (m.isGroup ? participants.find((u) => (u.phoneNumber || u.id) === this.decodeJid((u.phoneNumber || u.id).endsWith("@s.whatsapp.net") ? this.user.jid : this.user.lid)) : null) || { admin: null }

    const isRAdmin = user.admin === "superadmin"
    const isAdmin = isRAdmin || user.admin === "admin"
    const isBotAdmin = bot.admin === "superadmin" || bot.admin === "admin"

    const ___dirname = path.join(path.dirname(fileURLToPath(import.meta.url)), "./plugins")
    for (let name in plugins) {
      let plugin = plugins[name]
      if (!plugin) continue
      if (plugin.disabled) continue
      const __filename = join(___dirname, name)
      if (typeof plugin.all === "function") {
        try {
          await plugin.all.call(this, m, {
            chatUpdate,
            __dirname: ___dirname,
            __filename,
          })
        } catch (e) {
          console.error(e)
          if (!global.db.data.settings[this.user.jid].noerror) {
            if (/AggregateError|Media upload failed on all hosts/i.test(e)) return
            for (let [jid] of global.config.owner.filter(([number, _, isDeveloper]) => isDeveloper && number)) {
              let data = (await this.onWhatsApp(jid))[0] || {}
              if (data.exists) m.reply(`*Plugin:* ${name}\n*Sender:* ${senderKey}\n*Chat:* ${m.chat}\n*Command:* ${m.text}\n\n\`\`\`${format(e)}\`\`\``.trim(), data.jid)
            }
          }
        }
      }
      if (!opts["restrict"])
        if (plugin.tags && plugin.tags.includes("admin")) {
          continue
        }
      const str2Regex = (str) => str.replace(/[|\\{}()[\]^$+*?.]/g, "\\$&")
      const prefix = new RegExp("^[" + (opts["prefix"] || "‎/!#.\\").replace(/[|\\{}()[\]^$+*?.\-\^]/g, "\\$&") + "]")
      let _prefix = plugin.customPrefix ? plugin.customPrefix : this.prefix ? this.prefix : prefix
      let match = (
        _prefix instanceof RegExp
          ? [[_prefix.exec(m.text), _prefix]]
          : Array.isArray(_prefix)
            ? _prefix.map((p) => {
                let re = p instanceof RegExp ? p : new RegExp(str2Regex(p))
                return [re.exec(m.text), re]
              })
            : typeof _prefix === "string"
              ? [[new RegExp(str2Regex(_prefix)).exec(m.text), new RegExp(str2Regex(_prefix))]]
              : [[[], new RegExp()]]
      ).find((p) => p[1])
      if (typeof plugin.before === "function") {
        if (m.isGroup && !isOwner) {
          let chatData = global.db.data.chats[m.chat]
          if ((!chatData?.expired || (chatData.expired > 0 && Date.now() > chatData.expired)) && !/_replyTextNew|_handleLid/i.test(name)) continue
        }
        if (
          await plugin.before.call(this, m, {
            match,
            conn: this,
            participants,
            groupMetadata,
            user,
            users: global.db.data.users,
            senderKey,
            bot,
            isMods,
            isOwner,
            isRAdmin,
            isAdmin,
            isBotAdmin,
            isPrems,
            chatUpdate,
            __dirname: ___dirname,
            __filename,
            setting: global.db.data.settings[this.user.jid],
          })
        )
          continue
      }
      if (typeof plugin !== "function") continue
      if ((usedPrefix = (match[0] || "")[0])) {
        let noPrefix = m.text.replace(usedPrefix, "")
        let [command, ...args] = noPrefix.trim().split` `.filter((v) => v)
        args = args || []
        let _args = noPrefix.trim().split` `.slice(1)
        let text = _args.join(" ")
        command = (command || "").toLowerCase()
        let fail = plugin.fail || global.dfail
        let isAccept = plugin.command instanceof RegExp ? plugin.command.test(command) : Array.isArray(plugin.command) ? plugin.command.some((cmd) => (cmd instanceof RegExp ? cmd.test(command) : cmd === command)) : typeof plugin.command === "string" ? plugin.command === command : false

        if (!isAccept) continue
        m.plugin = name

        let user = global.db.data.users[senderKey]
        let userGroup = global.db.data.chats[m.chat]?.member?.[senderKey]
        let chat = global.db.data.chats[m.chat]
        let setting = global.db.data.settings[this.user.jid]
        let bot = global.db.data.bots

        if (typeof m.text !== "string") m.text = ""
        if (setting.self && !isOwner) return
        if (opts["pconly"] && m.isGroup) return

        if (!/main-setnumber/i.test(name) && senderKey.endsWith("@lid")) {
          this.readAndComposing(m)
          return conn.textInput(m.chat, `Nomor kamu belum ada didatabase, silahkan masukan terlebih dahulu! \n\nSilahkan Reply/Balas pesan ini dengan Nomor WhatsApp kamu!`, false, `!setnumber INPUT`, m)
        }

        if (!/main-setnumber|topup|exp-login|exp-logout|_orderProses|fun-suitpvp_ans|_cekVerifCode|game-werewolf_ans|rpg-referal|main-sewa|main-premium|info-owner|exp-daftar|exp-verif/i.test(name) && opts["gconly"] && !m.isGroup && !isPrems && Date.now() - user.pc < 21600000) return
        if (!/main-setnumber|topup|exp-login|exp-logout|_orderProses|fun-suitpvp_ans|_cekVerifCode|game-werewolf_ans|rpg-referal|main-sewa|main-premium|info-owner|exp-daftar|exp-verif/i.test(name) && opts["gconly"] && !m.isGroup && !isPrems && Date.now() - user.pc > 21600000) {
          this.readAndComposing(m)
          return this.adReply(m.chat, `Hallo Kak, ${await this.getName(senderKey)} \n\nMohon maaf saat ini ${this.user.name} sedang didalam mode *Group Only*, untuk menggunakan ${this.user.name} di Private Chat anda harus menjadi *User Premium*\nUntuk menjadi *User Premium* silahkan ketik *#premium* \n\nAtau kamu bisa join Group dibawah ini:\n${global.config.group}`, global.config.watermark, null, THUMBNAIL_IMG, global.config.group, m).then(() => {
            user.pc = Date.now()
          })
        }

        if (m.isGroup && !isOwner && (!chat?.expired || (chat.expired > 0 && Date.now() > chat.expired))) {
          const isAllowedCommand = /main-sewa|main-premium|topup-pembayaran|topup-perpanjang|topup-deposit/i.test(name)
          if (!isAllowedCommand) {
            const oneHour = 3600000
            const lastNotif = chat?.lastSewaNotif || 0
            if (Date.now() - lastNotif >= oneHour) {
              if (chat) chat.lastSewaNotif = Date.now()
              this.readAndComposing(m)
              return m.reply(`Bot saat ini belum disewa, silahkan lakukan sewa terlebih dahulu untuk menggunakan bot.\n\nKetik *${usedPrefix}sewa* untuk melihat daftar paket sewa.`)
            }
            return
          }
        }

        if (m.chat in global.db.data.chats || senderKey in global.db.data.users) {
          if (!/group-info/i.test(name) && !isAdmin && chat?.adminOnly) return
          if (!/group-modebot|owner-unbanchat|owner-exec|owner-exec2|tool-delete/i.test(name) && (chat?.isBanned || chat?.mute)) return
          if (!/group-unbanuser|info-cekbanned/i.test(name) && (user?.banned || userGroup?.banned)) return

          if (m.isGroup) {
            chat.member[senderKey].command++
            chat.member[senderKey].commandTotal++
            chat.member[senderKey].lastCmd = Date.now()
          }

          if (user) {
            user.command++
            user.commandTotal++
            user.lastCmd = Date.now()
          }
        }

        await this.readAndComposing(m)

        if (!this.spam) this.spam = {}
        const isExemptCommand = /topup|main-premium|main-sewa/i.test(name)

        if (!isPrems && !isExemptCommand) {
          const currentTime = Date.now()
          const spamDelay = 10000
          const banDuration = 60000
          const cleanupTime = 60 * 60 * 1000

          if (senderKey in this.spam) {
            const timeSinceLastSpam = currentTime - this.spam[senderKey].lastSpam

            if (timeSinceLastSpam < spamDelay) {
              this.spam[senderKey].count++

              if (this.spam[senderKey].count >= 2) {
                m.reply("*Spam Detected!* \n" + "_Kamu Di Mute Selama 1 Menit!_ \n\n" + "_*Note:* Gunakan Command Dengan Delay 10 Detik per Command_")

                user.banned = true

                if (currentTime < (user.bannedTime || 0)) {
                  user.bannedTime += banDuration
                } else {
                  user.bannedTime = currentTime + banDuration
                }

                return
              }
            } else {
              this.spam[senderKey].count = 1
              this.spam[senderKey].lastSpam = currentTime
            }
          } else {
            this.spam[senderKey] = {
              count: 1,
              lastSpam: currentTime,
              timeOut: setTimeout(() => {
                if (senderKey in this.spam) {
                  delete this.spam[senderKey]
                }
              }, cleanupTime),
            }
          }
        }

        if (setting.delay > 0) await delay(setting.delay)

        if (plugin.platformOnly && !isPlatformDev) {
          fail("mods", m, this)
          continue
        }
        if (plugin.mods && !isMods) {
          fail("mods", m, this)
          continue
        }
        if (plugin.owner && !isOwner) {
          fail("owner", m, this)
          continue
        }
        if (plugin.premium && !isPrems) {
          fail("premium", m, this)
          continue
        }
        if (plugin.group && !m.isGroup) {
          fail("group", m, this)
          continue
        } else if (plugin.botAdmin && !isBotAdmin) {
          fail("botAdmin", m, this)
          continue
        } else if (plugin.admin && !isAdmin) {
          fail("admin", m, this)
          continue
        }
        if (plugin.private && m.isGroup) {
          fail("private", m, this)
          continue
        }
        if (plugin.register && !_user.registered) {
          fail("unreg", m, this)
          continue
        }

        if (plugin.onlyprem && !m.isGroup && !isPrems) {
          fail("onlyprem", m, this)
          continue
        }
        if (plugin.rpg && m.isGroup && !chat.rpg) {
          fail("rpg", m, this)
          continue
        }
        if (plugin.game && m.isGroup && !chat.game) {
          fail("game", m, this)
          continue
        }
        if (plugin.nsfw && m.isGroup && !chat.nsfw) {
          fail("nsfw", m, this)
          continue
        }

        m.isCommand = true
        let xp = "exp" in plugin ? parseInt(plugin.exp) : 17
        if (xp > 200) m.reply("Ngecit -_-")
        else m.exp += xp
        if (plugin.limit && !isPrems && _user.limit < plugin.limit * 1) {
          fail("limitExp", m, this)
          continue
        }
        if (plugin.energy && _user.energy < plugin.energy * 1) {
          fail("energy", m, this)
          continue
        }
        if (plugin.level > _user.level) {
          this.adReply(m.chat, `Untuk menggunakan fitur ini, kamu harus berada di level ${plugin.level}`, "ＡＫＳＥＳ ＤＩＴＯＬＡＫ", global.config.watermark, DENIED_IMG, global.config.website, m, false)
          continue
        }
        if (plugin.age > _user.age) {
          this.adReply(m.chat, `Untuk menggunakan fitur ini, kamu harus berumur ${plugin.age} Tahun`, "ＡＫＳＥＳ ＤＩＴＯＬＡＫ", global.config.watermark, DENIED_IMG, global.config.website, m, false)
          continue
        }
        if ((plugin.nsfw && !setting.nsfw) || (plugin.rpg && !setting.rpg) || (plugin.game && !setting.game)) {
          this.adReply(m.chat, "Fitur ini sedang DI-Nonaktifkan oleh Owner!", "ＡＫＳＥＳ ＤＩＴＯＬＡＫ", global.config.watermark, DENIED_IMG, global.config.website, m, false)
          continue
        }
        if (plugin.botUtama && global.conn.user.jid != this.user.jid) {
          this.adReply(m.chat, "Fitur ini hanya dapat digunakan oleh Bot Utama!", "ＡＫＳＥＳ ＤＩＴＯＬＡＫ", global.config.watermark, DENIED_IMG, global.config.website, m, false)
          continue
        }
        let extra = {
          match,
          usedPrefix,
          noPrefix,
          _args,
          args,
          command,
          text,
          conn: this,
          participants,
          groupMetadata,
          user,
          users: global.db.data.users,
          senderKey,
          bot,
          isMods,
          isPlatformAdmin: isPlatformDev,
          isTenantOwner: isTenantOwn,
          isOwner,
          isRAdmin,
          isAdmin,
          isBotAdmin,
          isPrems,
          chatUpdate,
          __dirname: ___dirname,
          __filename,
        }
        try {
          await plugin.call(this, m, extra)
          m.energy = m.energy || plugin.energy || false
          if (!isPrems) m.limit = m.limit || plugin.limit || false
        } catch (e) {
          m.error = e
          console.error(e)

          const MAX_ERROR_LOGS = 10
          const statEntry = global.db.data.stats[name]
          if (statEntry) {
            if (!Array.isArray(statEntry.errors)) statEntry.errors = []
            statEntry.errors.unshift({
              timestamp: Date.now(),
              sender: senderKey,
              command: `${usedPrefix}${command} ${args.join(" ")}`.trim(),
              message: format(e),
            })
            if (statEntry.errors.length > MAX_ERROR_LOGS) statEntry.errors.length = MAX_ERROR_LOGS
          }

          if (e && setting.noerror) {
            m.reply(global.config.errorMsg)
          } else if (e) {
            if (/AggregateError|Media upload failed on all hosts/i.test(e)) return m.reply(global.config.errorMsg)
            let text = format(e)
            for (let key of Object.values(global.config.APIKeys)) text = text.replace(new RegExp(key, "g"), "#HIDDEN#")
            if (e.name)
              for (let [jid] of global.config.owner.filter(([number, _, isDeveloper]) => isDeveloper && number)) {
                let data = (await this.onWhatsApp(jid))[0] || {}
                if (data.exists) m.reply(`*🗂️ Plugin:* ${m.plugin}\n*👤 Sender:* ${senderKey}\n*💬 Chat:* ${m.chat}\n*💻 Command:* ${usedPrefix}${command} ${args.join(" ")}\n📄 *Error Logs:*\n\n\`\`\`${text}\`\`\``.trim(), data.jid)
              }
            m.reply(text)
          }
        } finally {
          if (typeof plugin.after === "function") {
            try {
              await plugin.after.call(this, m, extra)
            } catch (e) {
              console.error(e)
            }
          }
        }
        break
      }
    }
  } catch (e) {
    console.error(e)
  } finally {
    if (opts["queque"] && m.text) {
      const quequeIndex = this.msgqueque.indexOf(m.id || m.key.id)
      if (quequeIndex !== -1) this.msgqueque.splice(quequeIndex, 1)
    }
    let user,
      stats = global.db.data.stats

    let senderKey = await checkUser(this, m.sender)

    if (m) {
      if (senderKey && (user = global.db.data.users[senderKey])) {
        user.exp += m.exp
        user.limit -= m.limit * 1
        user.energy -= m.energy * 1
      }

      let stat
      if (m.plugin) {
        let now = +new Date()
        if (m.plugin in stats) {
          stat = stats[m.plugin]
          if (!isNumber(stat.total)) stat.total = 1
          if (!isNumber(stat.success)) stat.success = m.error != null ? 0 : 1
          if (!isNumber(stat.last)) stat.last = now
          if (!isNumber(stat.lastSuccess)) stat.lastSuccess = m.error != null ? 0 : now
        } else
          stat = stats[m.plugin] = {
            total: 1,
            success: m.error != null ? 0 : 1,
            last: now,
            lastSuccess: m.error != null ? 0 : now,
            errors: [],
          }
        stat.total += 1
        stat.last = now
        if (m.error == null) {
          stat.success += 1
          stat.lastSuccess = now
        }
      }
    }

    try {
      if (!opts["noprint"]) await printMessage(m, this)
    } catch (e) {
      console.log(m, m.quoted, e)
    }

    let chat = global.db.data.chats[m.chat]

    if (user) {
      user.chat++
      user.chatTotal++
      user.lastseen = Date.now()
    }

    if (m.isGroup) {
      try {
        if (chat?.member?.[senderKey]) {
          chat.member[senderKey].chat++
          chat.member[senderKey].chatTotal++
          chat.member[senderKey].lastseen = Date.now()
        }
      } catch (e) {}
    }
  }
}

export async function participantsUpdate({ id, participants, action }) {
  try {
    if (global.db.data == null) await global.loadDatabase()
    let chat = global.db.data.chats[id] || {}
    let text = ""

    switch (action) {
      case "add": {
        if (!chat.welcome) return
        let groupMetadata = (await this.groupMetadata(id).catch(() => null)) || (this.chats[id] || {}).metadata || {}
        for (let user of participants) {
          const senderKey = await checkUser(this, user.phoneNumber || user.id)
          if (!senderKey) continue
          if (chat.member?.[senderKey] && !chat.member[senderKey].joined) chat.member[senderKey].joined = Date.now()
          if (senderKey === this.decodeJid(this.user.jid)) continue

          if (chat.blacklist?.includes(senderKey)) {
            await this.groupParticipantsUpdate(id, [senderKey], "remove").catch(console.error)
            continue
          }

          let name = await this.getName(senderKey)
          let pp = await this.getProfileImage(senderKey)
          let img = await welcomeBanner(pp, name, await this.getName(id), "welcome").catch(() => null)
          text = chat.sWelcome || this.welcome || "Welcome, @user"
          text = text
            .replace("@subject", await this.getName(id))
            .replace("@desc", groupMetadata?.desc?.toString() || "unknow")
            .replace("@user", await this.tagUser(senderKey))
          if (img) {
            await this.sendFile(id, img, "welcome.jpg", text.trim()).catch(console.error)
          } else {
            await this.reply(id, text.trim(), false).catch(console.error)
          }
        }
        break
      }
      case "remove": {
        if (!chat.welcome) return
        let groupMetadata = (await this.groupMetadata(id).catch(() => null)) || (this.chats[id] || {}).metadata || {}
        for (let user of participants) {
          const senderKey = await checkUser(this, user.phoneNumber || user.id)
          if (!senderKey) continue
          if (senderKey === this.decodeJid(this.user.jid)) continue

          let name = await this.getName(senderKey)
          let pp = await this.getProfileImage(senderKey)
          let img = await welcomeBanner(pp, name, await this.getName(id), "bye").catch(() => null)
          text = chat.sBye || this.bye || "Bye @user"
          text = text
            .replace("@subject", await this.getName(id))
            .replace("@desc", groupMetadata?.desc?.toString() || "unknow")
            .replace("@user", await this.tagUser(senderKey))
          if (img) {
            await this.sendFile(id, img, "bye.jpg", text.trim()).catch(console.error)
          } else {
            await this.reply(id, text.trim(), false).catch(console.error)
          }
        }
        break
      }
      case "promote":
        text = chat.sPromote || this.spromote || "@user ```is now Admin```"
      case "demote":
        if (!text) text = chat.sDemote || this.sdemote || "@user ```is no longer Admin```"
        const senderKey = await checkUser(this, participants[0]?.phoneNumber || participants[0]?.id)
        if (!senderKey) return

        text = text.replace("@user", await this.tagUser(senderKey))
        if (chat.detect) await this.reply(id, text, false).catch(console.error)
        break
    }
  } catch (e) {
    console.error(e)
  }
}

export async function deleteUpdate(message) {
  try {
    const { fromMe, id, participant } = message

    const senderKey = await checkUser(this, participant || "")
    if (!senderKey) return

    if (fromMe) return

    let msg = this.loadMessage(id)
    if (!msg) return

    let chat = global.db.data.chats[msg.chat] || {}
    if (!chat.antidelete) return

    const send = await this.reply(
      msg.chat,
      `
⧻Terdeteksi ${await this.tagUser(senderKey)} telah menghapus pesan
Untuk mematikan fitur ini, ketik
*.enable delete*
`.trim(),
    )
    this.reply(msg.chat, msg.text, send)
  } catch (e) {
    console.error(e)
  }
}

global.dfail = async (type, m, conn) => {
  let msg = {
    owner: "Command ini hanya dapat digunakan oleh *Owner*!",
    mods: "Command ini hanya dapat digunakan oleh *Developer*!",
    premium: "Command ini hanya untuk member *Premium*!",
    group: "Command ini hanya dapat digunakan di *Group*!",
    private: "Command ini hanya dapat digunakan di *Chat Pribadi*!",
    admin: "Command ini hanya dapat digunakan oleh *Admin*!",
    botAdmin: `Jadikan ${conn.user.name} sebagai *Admin* untuk menggunakan command ini.`,
    onlyprem: "Hanya user *Premium* yang dapat menggunakan fitur ini di *Chat Pribadi*!",
    nsfw: "Admin menonaktifkan fitur *NSFW* di grup ini!",
    rpg: "Admin menonaktifkan fitur *RPG Game* di grup ini!",
    game: "Admin menonaktifkan fitur *Game* di grup ini!",
    limitExp: "Limit kamu telah habis, beberapa command tidak dapat diakses!\n\n_Untuk mendapatkan limit *Unlimited*, silakan beli *Premium* atau tunggu reset limit pada tengah malam._",
    restrict: "Fitur ini tidak dapat digunakan!",
    energy: "Energi kamu telah habis. Silakan isi energi dengan *#makan*.",
    unreg: `Silakan daftar ke *Database* ${conn.user.name} terlebih dahulu jika ingin menggunakan fitur ini!`,
  }[type]

  if (msg && /unreg/i.test(type)) {
    const contextInfo = await getAdReply(conn, "ＡＫＳＥＳ ＤＩＴＯＬＡＫ", global.config.watermark, DENIED_IMG, null, null, true)
    await conn.textOptions(m.chat, msg, false, [[".daftar", "Daftar"]], m, { ...contextInfo })
  } else if (msg) {
    await conn.adReply(m.chat, msg, "ＡＫＳＥＳ ＤＩＴＯＬＡＫ", global.config.watermark, DENIED_IMG, global.config.website, m, false)
  }
}

let file = Helper.__filename(import.meta.url, true)
watchFile(file, async () => {
  unwatchFile(file)
  console.warn("Update 'handler.js'")
  if (global.reloadHandler) console.log(await global.reloadHandler())
})

async function welcomeBanner(avatar, name, subject, type) {
  const title = (type == "welcome" ? "Halo, " : "Sayonara, ") + name
  const desc = (type == "welcome" ? "Selamat datang ke " : "Keluar dari ") + subject
  const background = fs.readFileSync("./media/welcome-bg.jpg")
  const backgroundUrl = await uploadFile(background)
  const welcome = await new canvafy.WelcomeLeave()
    .setAvatar(avatar)
    .setBackground("image", backgroundUrl)
    .setTitle(title.length > 20 ? title.substring(0, 16) + ".." : title)
    .setDescription(desc.length > 70 ? desc.substring(0, 65) + ".." : desc)
    .setBorder("#2a2e35")
    .setAvatarBorder("#2a2e35")
    .setOverlayOpacity(0.3)
    .build()
  return welcome
}
