import chalk from 'chalk'

async function getLidFromJid(id, conn) {
    if (id.endsWith('@lid')) return id
    const res = await conn.onWhatsApp(id).catch(() => [])
    return res[0]?.lid || id
}

export async function checkUser(m) {
    const users = global.db.data.users
    const messageType = m.sender.endsWith('@lid') ? 'lid' : 's.whatsapp.net'
    console.log(chalk.greenBright('Message Type:'), messageType)

    if (messageType === 's.whatsapp.net') {
        const user = users[m.sender] || false
        if (user) {
            const lid = await getLidFromJid(m.sender, conn)
            if (!user?.lid) user.lid = lid
        }
        return m.sender
    }

    if (messageType === 'lid') {
        const user = users[m.sender] || false
        if (!user) {
            const userLid = Object.keys(users).find(key => users[key].lid === m.sender)
            if (userLid) return userLid
        }
        return m.sender
    }

    console.error('Unknown message type:', messageType)
    return m.sender
}