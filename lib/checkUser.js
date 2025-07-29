import chalk from 'chalk'

async function getLidFromJid(id, conn) {
    if (id.endsWith('@lid')) return id
    const res = await conn.onWhatsApp(id).catch(() => [])
    return res[0]?.lid || id
}

export async function checkUser(conn, sender) {
    const users = global.db.data.users
    const messageType = sender.endsWith('@lid') ? 'lid' : 's.whatsapp.net'
    console.log(chalk.greenBright('Message Type:'), messageType)

    if (messageType === 's.whatsapp.net') {
        const user = users[sender] || false
        if (user) {
            const lid = await getLidFromJid(sender, conn)
            if (!user?.lid) user.lid = lid
        }
        return sender
    }

    if (messageType === 'lid') {
        const user = users[sender] || false
        if (!user) {
            const userLid = Object.keys(users).find(key => users[key].lid === sender)
            if (userLid) return userLid
        }
        return sender
    }

    console.error('Unknown message type:', messageType)
    return sender
}