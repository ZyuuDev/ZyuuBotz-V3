import { checkUser } from "../../lib/checkUser.js"
import fs from 'fs'

const handler = async (m, { conn, text, senderKey }) => {
    try {
        await conn.loading(m, conn)

        const who = m.mentionedJid && m.mentionedJid[0] ? m.mentionedJid[0] : m.fromMe ? conn.user.jid : text ? text.replace(/[^0-9]/g, '') + '@s.whatsapp.net' : senderKey
        
        const quotedKey = await checkUser(conn, who)
        
        const user = global.db.data.users[quotedKey]

        const isMods = [conn.decodeJid(global.conn.user.id), ...global.config.owner.filter(([number, _, isDeveloper]) => number && isDeveloper).map(([number]) => number)].map(v => v.replace(/[^0-9]/g, '') + '@s.whatsapp.net').includes(quotedKey)
        const isOwner = m.fromMe || isMods || [conn.decodeJid(global.conn.user.id), ...global.config.owner.filter(([number, _, isDeveloper]) => number && !isDeveloper).map(([number]) => number)].map(v => v.replace(/[^0-9]/g, '') + '@s.whatsapp.net').includes(quotedKey)
        const isPrems = isOwner || new Date() - user.premiumTime < 0

        const isExist = (await conn.onWhatsApp(quotedKey))[0].exists || {}
        if (!isExist) return m.reply('Nomor tersebut tidak valid!')
        if (typeof user == 'undefined') return m.reply('Pengguna tidak ada didalam data base')
        const pp = await conn.profilePictureUrl(quotedKey, 'image').catch(_ => fs.readFileSync('./src/avatar_contact.png'))
        const bio = await conn.fetchStatus(quotedKey).catch(_ => 'Tidak Ada Bio')

        const name = user.registered ? user.name : conn.getName(quotedKey)
        const caption = `
– User Info

┌ • Username : ${name}
│ • Umur : ${user.registered ? user.age : ''}
│ • Status : ${isMods ? 'Developer': isOwner ? 'Owner': isPrems ? 'Premium User': user.level > 999 ? 'Elite User': 'Free User'}
│ • Verified : ${user?.verif ? "✅": "❌"}
│ • Bio : ${bio.status ? bio.status : bio}
│ • Hubungan : ${user.pacar != "" ? `Berpacaran dengan @${user.pacar.split("@")[0]} sejak ${dateTime(user.pacaranTime)}`: "Tidak ada"}
└ • Link : https://wa.me/${quotedKey.split`@`[0]}

– RPG Info

┌ • Level : ${toRupiah(user.level)}
│ • Exp : ${toRupiah(user.exp)}
│ • Money : ${toRupiah(user.money)}
└ • Bank : ${toRupiah(user.bank)}

🌟 Premium : ${isPrems ? "✅": "❌"}
📑 Registered : ${user.registered ? '✅ ( ' + await dateTime(user.regTime) + ' )': '❌'}
`.trim()

        await conn.sendFile(m.chat, pp, 'profile.jpeg', caption, m, false, { contextInfo: { mentionedJid: [quotedKey, user.pacar] } })
    } finally {
        await conn.loading(m, conn, true)
    }
}
handler.help = ['profile']
handler.tags = ['xp']
handler.command = /^(profile|profil)$/i
export default handler

function dateTime(timestamp) {
	const dateReg = new Date(timestamp)
    const options = { year: 'numeric', month: 'long', day: 'numeric' };
    const formattedDate = dateReg.toLocaleDateString('id-ID', options);
    return formattedDate
}

const toRupiah = number => parseInt(number).toLocaleString().replace(/,/g, ".")