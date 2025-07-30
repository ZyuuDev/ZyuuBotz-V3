import { checkUser } from '../../lib/checkUser.js'

let handler = async (m, { senderKey, text, conn, usedPrefix, command }) => {
	let why = `*Contoh:*\n${usedPrefix + command} @${senderKey.split("@")[0]}`
	let who = m.mentionedJid[0] ? m.mentionedJid[0] : m.quoted ? m.quoted.sender : text ? text.replace(/[^0-9]/g, '') + '@s.whatsapp.net' : false
	if (!who) conn.reply(m.chat, why, m, { mentions: [senderKey] })

	const quotedKey = await checkUser(conn, who)
	
	let res = [];
	
	switch (command) {
		case "blok":
		case "block":
			if (quotedKey) await conn.updateBlockStatus(quotedKey, "block").then(() => {
				res.push(quotedKey);
			})
			else conn.reply(m.chat, why, m, { mentions: [senderKey] })
		break
        case "unblok":
        case "unblock":
        	if (quotedKey) await conn.updateBlockStatus(quotedKey, "unblock").then(() => {
				res.push(quotedKey);
			})
			else conn.reply(m.chat, why, m, { mentions: [senderKey] })
        break
	}
	if (res[0]) conn.reply(m.chat, `Sukses ${command} ${res ? `${res.map(v => '@' + v.split("@")[0])}` : ''}`, m, { mentions: res })
}
handler.help = ["block", "unblock"]
handler.tags = ["owner"]
handler.command = /^(block|unblock)$/i
handler.owner = true

export default handler