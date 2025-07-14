import moment from 'moment-timezone'
import fs from 'fs'

// Constants
const CHAT_TYPES = {
    WHATSAPP_NET: "@s.whatsapp.net",
    GROUP: "@g.us"
}

const PERMISSIONS = {
    ADMIN: 'admin',
    OWNER: 'owner',
    MODS: 'mods',
    PREMIUM: 'premium'
}

const VALID_SETTINGS = [
    'welcome', 'notifadzan', 'antibot', 'otakunews', 'komikunews',
    'antiimage', 'notifgempa', 'adminonly', 'anticustomtext', 'autodownload',
    'autolevelup', 'detect', 'antiviewonce', 'antivn', 'antidelete',
    'text', 'public', 'antilink', 'antilinkgc', 'antilinkwa', 'nsfw',
    'rpg', 'antivirtex', 'composing', 'adreply', 'loading', 'loadingText',
    'allnsfw', 'button', 'allrpg', 'allgame', 'noerror', 'antisticker',
    'antibadword', 'antitoxic', 'restrict', 'game', 'anticall',
    'whitelistmycontacts', 'autobackup', 'autocleartmp', 'autorestock',
    'autoread', 'noprint', 'pconly', 'gconly', 'swonly'
]

const GREETINGS = [
    { min: 0, max: 3, text: 'Selamat Malam' },
    { min: 4, max: 10, text: 'Selamat Pagi' },
    { min: 11, max: 14, text: 'Selamat Siang' },
    { min: 15, max: 17, text: 'Selamat Sore' },
    { min: 18, max: 23, text: 'Selamat Malam' }
]

/**
 * Get appropriate greeting based on current time
 * @returns {string} Greeting message
 */
function wish() {
    const hour = parseInt(moment.tz('Asia/Jakarta').format('HH'))
    return GREETINGS.find(g => hour >= g.min && hour <= g.max)?.text || 'Hi'
}

/**
 * Helper function to update group settings
 * @param {Object} chat - Chat object
 * @param {Object} m - Message object
 * @param {Function} conn - Connection object
 * @param {string} settingName - Name of the setting to update
 * @param {boolean} isEnable - Enable or disable
 * @param {boolean} isAdmin - Is user admin
 * @param {boolean} isOwner - Is user owner
 * @param {boolean} requireAdmin - Require admin permission
 * @returns {boolean} Success status
 */
function updateGroupSetting(chat, m, conn, settingName, isEnable, isAdmin, isOwner, requireAdmin = true) {
    if (!m.isGroup) {
        global.dfail('group', m, conn)
        return false
    }
    
    if (requireAdmin && !(isAdmin || isOwner)) {
        global.dfail('admin', m, conn)
        return false
    }
    
    // Special case for antidelete (inverted logic)
    if (settingName === 'antidelete') {
        chat[settingName] = !isEnable
    } else {
        chat[settingName] = isEnable
    }
    
    return true
}

/**
 * Helper function to update bot settings
 * @param {Object} bot - Bot settings object
 * @param {Object} m - Message object
 * @param {Function} conn - Connection object
 * @param {string} settingName - Name of the setting to update
 * @param {boolean} isEnable - Enable or disable
 * @param {boolean} isOwner - Is user owner
 * @param {boolean} isMods - Is user moderator
 * @param {string} requiredPermission - Required permission level
 * @returns {boolean} Success status
 */
function updateBotSetting(bot, m, conn, settingName, isEnable, isOwner, isMods, requiredPermission) {
    if (requiredPermission === PERMISSIONS.OWNER && !isOwner) {
        global.dfail('owner', m, conn)
        return false
    }
    
    if (requiredPermission === PERMISSIONS.MODS && !isMods) {
        global.dfail('mods', m, conn)
        return false
    }
    
    bot[settingName] = isEnable
    return true
}

/**
 * Helper function to update global options
 * @param {string} optionName - Name of the option to update
 * @param {boolean} isEnable - Enable or disable
 * @param {boolean} isMods - Is user moderator
 * @param {Object} m - Message object
 * @param {Function} conn - Connection object
 * @returns {boolean} Success status
 */
function updateGlobalOption(optionName, isEnable, isMods, m, conn) {
    if (!isMods) {
        global.dfail('mods', m, conn)
        return false
    }
    
    global.opts[optionName] = isEnable
    return true
}

/**
 * Generate settings caption
 * @param {Object} chat - Chat object
 * @param {Object} bot - Bot settings object
 * @param {boolean} isOwner - Is user owner
 * @param {Object} m - Message object
 * @param {string} usedPrefix - Command prefix
 * @param {string} command - Command name
 * @returns {string} Settings caption
 */
function generateSettingsCaption(chat, bot, isOwner, m, usedPrefix, command) {
    const adminCommands = !isOwner || m.chat.endsWith(CHAT_TYPES.GROUP) ? `
*ADMIN COMMAND :*
• adminonly ${chat.adminOnly ? '*( ON )*' : '*( OFF )*'}
• antilink ${chat.antiLinks ? '*( ON )*' : '*( OFF )*'}
• antivn ${chat.antiVn ? '*( ON )*' : '*( OFF )*'}
• antilinkgc ${chat.antiLinkGc ? '*( ON )*' : '*( OFF )*'}
• antilinkwa ${chat.antiLinkWa ? '*( ON )*' : '*( OFF )*'}
• antitoxic ${chat.antiToxic ? '*( ON )*' : '*( OFF )*'}
• antibadword ${chat.antiBadword ? '*( ON )*' : '*( OFF )*'}
• antidelete ${chat.antidelete ? '*( ON )*' : '*( OFF )*'}
• antisticker ${chat.antiSticker ? '*( ON )*' : '*( OFF )*'}
• antiimage ${chat.antiImage ? '*( ON )*' : '*( OFF )*'}
• anticustomtext ${chat.antiCustomText ? '*( ON )*' : '*( OFF )*'}
• restrict ${chat.pembatasan ? '*( ON )*' : '*( OFF )*'}
• game ${chat.game ? '*( ON )*' : '*( OFF )*'}
• rpg ${chat.rpg ? '*( ON )*' : '*( OFF )*'}
• nsfw ${chat.nsfw ? '*( ON )*' : '*( OFF )*'}
• welcome ${chat.welcome ? '*( ON )*' : '*( OFF )*'}
• autolevelup ${chat.autolevelup ? '*( ON )*' : '*( OFF )*'}
• autodownload ${chat.autodownload ? '*( ON )*' : '*( OFF )*'}
• notifgempa ${chat.notifgempa ? '*( ON )*' : '*( OFF )*'}
• notifadzan ${chat.notifAdzan ? '*( ON )*' : '*( OFF )*'}
` : ""

    const ownerCommands = isOwner ? `
*OWNER COMMAND :*
• autobackup ${bot.backup ? '*( ON )*' : '*( OFF )*'}
• autoread ${bot.autoread ? '*( ON )*' : '*( OFF )*'}
• composing ${bot.composing ? '*( ON )*' : '*( OFF )*'}
• gconly ${global.opts.gconly ? '*( ON )*' : '*( OFF )*'}
• pconly ${global.opts.pconly ? '*( ON )*' : '*( OFF )*'}
• public ${!global.opts.self ? '*( ON )*' : '*( OFF )*'}
• swonly ${global.opts.swonly ? '*( ON )*' : '*( OFF )*'}
• anticall ${bot.anticall ? '*( ON )*' : '*( OFF )*'}
• noprint ${global.opts.noprint ? '*( ON )*' : '*( OFF )*'}
• adreply ${bot.adReply ? '*( ON )*' : '*( OFF )*'}
• noerror ${bot.noerror ? '*( ON )*' : '*( OFF )*'}
• allrpg ${bot.rpg ? '*( ON )*' : '*( OFF )*'}
• allnsfw ${bot.nsfw ? '*( ON )*' : '*( OFF )*'}
• allgame ${bot.game ? '*( ON )*' : '*( OFF )*'}
• loading ${bot.loading ? '*( ON )*' : '*( OFF )*'}
• loadingText ${bot.loadingText ? '*( ON )*' : '*( OFF )*'}
` : ""

    return `${adminCommands}${ownerCommands}
––––––––––––––––––––––––

💁🏻‍♂ Tip :
➠ Type Command :
${usedPrefix + command} [options]
• Contoh :
${usedPrefix + command} adminonly
`.trim()
}

/**
 * Main handler function
 */
let handler = async (m, { conn, usedPrefix, command, args, isOwner, isAdmin, isMods, isPrems }) => {
    try {
        // Input validation
        if (!isOwner && m.chat.endsWith(CHAT_TYPES.WHATSAPP_NET)) {
            return global.dfail('group', m, conn)
        }

        const isEnable = /true|enable|(turn)?on|1/i.test(command)
        const chat = global.db.data.chats[m.chat]
        const user = global.db.data.users[m.sender]
        const bot = global.db.data.settings[conn.user.jid] || {}
        const name = user.registered ? user.name : conn.getName(m.sender)
        const type = (args[0] || '').toLowerCase()

        // Validate setting type
        if (type && !VALID_SETTINGS.includes(type)) {
            return conn.adReply(m.chat, 
                generateSettingsCaption(chat, bot, isOwner, m, usedPrefix, command), 
                wish() + ' ' + name, 
                'Setting tidak valid! Gunakan setting yang tersedia.',
                fs.readFileSync('./media/thumbnail.jpg'), 
                global.config.website, m)
        }

        let isAll = false
        let success = false

        // Process settings
        switch (type) {
            // Group settings that require admin permission
            case 'welcome':
            case 'notifadzan':
            case 'antibot':
            case 'otakunews':
            case 'komikunews':
            case 'antiimage':
            case 'notifgempa':
            case 'adminonly':
            case 'anticustomtext':
            case 'detect':
            case 'antiviewonce':
            case 'antivn':
            case 'antidelete':
            case 'text':
            case 'antilink':
            case 'antilinkgc':
            case 'antilinkwa':
            case 'nsfw':
            case 'rpg':
            case 'antivirtex':
            case 'antisticker':
            case 'antibadword':
            case 'antitoxic':
            case 'restrict':
            case 'game':
                // Map setting names to actual property names
                const settingMap = {
                    'welcome': 'welcome',
                    'notifadzan': 'notifAdzan',
                    'antibot': 'antiBot',
                    'otakunews': 'otakuNews',
                    'komikunews': 'komikuNews',
                    'antiimage': 'antiImage',
                    'notifgempa': 'notifgempa',
                    'adminonly': 'adminOnly',
                    'anticustomtext': 'antiCustomText',
                    'detect': 'detect',
                    'antiviewonce': 'viewonce',
                    'antivn': 'antiVn',
                    'antidelete': 'antidelete',
                    'text': 'teks',
                    'antilink': 'antiLinks',
                    'antilinkgc': 'antiLinkGc',
                    'antilinkwa': 'antiLinkWa',
                    'nsfw': 'nsfw',
                    'rpg': 'rpg',
                    'antivirtex': 'antiVirtex',
                    'antisticker': 'antiSticker',
                    'antibadword': 'antiBadword',
                    'antitoxic': 'antiToxic',
                    'restrict': 'pembatasan',
                    'game': 'game'
                }
                
                success = updateGroupSetting(chat, m, conn, settingMap[type], isEnable, isAdmin, isOwner)
                break

            // Settings that can be used in both group and private (with different permissions)
            case 'autodownload':
            case 'autolevelup':
                if (m.isGroup) {
                    success = updateGroupSetting(chat, m, conn, type, isEnable, isAdmin, isOwner)
                } else {
                    if (!isPrems) {
                        global.dfail('premium', m, conn)
                        return
                    }
                    user[type] = isEnable
                    success = true
                    isUser = true
                }
                break

            // Global settings
            case 'public':
                success = updateGlobalOption('self', !isEnable, isMods, m, conn)
                isAll = true
                break

            case 'pconly':
            case 'gconly':
            case 'swonly':
            case 'noprint':
                success = updateGlobalOption(type, isEnable, isMods, m, conn)
                isAll = true
                break

            // Bot settings for mods
            case 'composing':
            case 'autoread':
                success = updateBotSetting(bot, m, conn, type, isEnable, isOwner, isMods, PERMISSIONS.MODS)
                isAll = true
                break

            // Bot settings for owner
            case 'adreply':
                success = updateBotSetting(bot, m, conn, 'adReply', isEnable, isOwner, isMods, PERMISSIONS.OWNER)
                isAll = true
                break

            case 'loading':
            case 'loadingText':
            case 'allnsfw':
            case 'allrpg':
            case 'allgame':
            case 'noerror':
            case 'autobackup':
            case 'autocleartmp':
            case 'autorestock':
                const botSettingMap = {
                    'loading': 'loading',
                    'loadingText': 'loadingText',
                    'allnsfw': 'nsfw',
                    'allrpg': 'rpg',
                    'allgame': 'game',
                    'noerror': 'noerror',
                    'autobackup': 'backup',
                    'autocleartmp': 'cleartmp',
                    'autorestock': 'autoRestock'
                }
                
                success = updateBotSetting(bot, m, conn, botSettingMap[type], isEnable, isOwner, isMods, PERMISSIONS.OWNER)
                isAll = true
                break

            case 'button':
                success = updateBotSetting(bot, m, conn, 'isButton', isEnable, isOwner, isMods, PERMISSIONS.OWNER)
                isAll = true
                break

            // Special cases
            case 'anticall':
                if (m.isGroup && !(isAdmin || isOwner)) {
                    global.dfail('admin', m, conn)
                    return
                }
                bot.anticall = isEnable
                success = true
                isAll = true
                break

            case 'whitelistmycontacts':
                if (!isOwner) {
                    global.dfail('owner', m, conn)
                    return
                }
                conn.callWhitelistMode = isEnable
                success = true
                isAll = true
                break

            default:
                return conn.adReply(m.chat, 
                    generateSettingsCaption(chat, bot, isOwner, m, usedPrefix, command), 
                    wish() + ' ' + name, 
                    'Setiap command memiliki fungsi masing masing', 
                    fs.readFileSync('./media/thumbnail.jpg'), 
                    global.config.website, m)
        }

        // Send success message
        if (success) {
            const scope = isAll ? 'bot ini' : (isUser ? 'user ini' : 'chat ini')
            await m.reply(`${type} berhasil ${isEnable ? 'dinyalakan' : 'dimatikan'} untuk ${scope}!`)
        }

    } catch (error) {
        console.error('Error in settings handler:', error)
        await m.reply('Terjadi kesalahan saat mengubah pengaturan. Silakan coba lagi.')
    }
}

// Handler configuration
handler.help = ['enable', 'disable']
handler.tags = ['tools']
handler.command = /^((en|dis)able|setting|settings|(tru|fals)e|(turn)?o(n|ff)|[01])$/i

export default handler