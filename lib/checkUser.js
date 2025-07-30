import chalk from 'chalk'

async function getLidFromJid(id, conn) {
    if (id.endsWith('@lid')) return id
    const res = await conn.onWhatsApp(id).catch(() => [])
    return res[0]?.lid || id
}

async function checkUser(conn, sender) {
    if (!sender || typeof sender !== 'string') {
        console.error('Invalid sender:', sender)
        return null
    }
    
    if (!sender.endsWith('@s.whatsapp.net') && !sender.endsWith('@lid')) {
        console.error('Sender must end with @s.whatsapp.net or @lid:', sender)
        return null
    }

    const users = global.db.data.users
    const messageType = sender.endsWith('@lid') ? 'lid' : 's.whatsapp.net'

    if (messageType === 's.whatsapp.net') {
        const user = users[sender] || false
        if (!user) return sender
        if (user?.lid) {
            if (user.lid === sender) {
                const lid = await getLidFromJid(sender, conn)
                if (!user?.lid) user.lid = lid
                return user.lid
            }
            return user.lid
        } else {
            const lid = await getLidFromJid(sender, conn)
            if (!user?.lid) user.lid = lid
            return user.lid
        }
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

export {
    checkUser,
    getLidFromJid
}