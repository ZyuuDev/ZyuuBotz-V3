import chalk from 'chalk'

async function getLidFromJid(id, conn) {
    if (id.endsWith('@lid')) return id
    const res = await conn.onWhatsApp(id).catch(() => [])
    return res[0]?.lid || id
}

export async function checkUser(conn, sender) {
    if (!sender || typeof sender !== 'string') {
        console.error('Invalid sender:', sender)
        return null
    }

    const isLid = sender.endsWith('@lid')
    const isWhatsApp = sender.endsWith('@s.whatsapp.net')

    if (!isLid && !isWhatsApp) {
        console.error('Sender must end with @s.whatsapp.net or @lid:', sender)
        return null
    }

    const users = global.db.data.users

    if (isWhatsApp) {
        const user = users[sender]
        if (user?.lid) {
            if (user.lid === sender) {
                const freshLid = await getLidFromJid(sender, conn)
                if (freshLid && freshLid !== sender) {
                    user.lid = freshLid
                    return freshLid
                }
            }
            return user.lid
        } else {
            const lid = await getLidFromJid(sender, conn)
            if (user) user.lid = lid
            return sender
        }
    }

    if (isLid) {
        const user = users[sender]
        if (!user) {
            const userLid = Object.keys(users).find(key => users[key].lid === sender)
            if (userLid) return userLid
        }
        return sender
    }

    return sender
}

export {
    getLidFromJid,
    checkUser
}