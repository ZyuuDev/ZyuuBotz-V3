var handler = async (m, { conn }) => {
    try {
        await global.loading(m, conn)
        if (!/viewOnce/.test(m.quoted?.mtype)) return m.reply('Itu Bukan Pesan ViewOnce')
        let mtype = Object.keys(m.quoted.message)[0]
        let buffer = await m.quoted.download()
        let caption = m.quoted.message[mtype].caption || ''
        
        if (caption.toLowerCase().includes('×')) {
            return m.reply('Not allowed by user')
        }
        
        await conn.sendFile(m.chat, buffer, null, caption, m)
    } finally {
        global.loading(m, conn, true)
    }
}
handler.help = ['read']
handler.tags = ['tools']
handler.command = /^(read|rvo|readviewonce)$/i
export default handler