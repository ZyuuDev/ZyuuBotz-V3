var handler = async (m, { conn }) => {
    try {
        await conn.loading(m, conn)
        if (!m.quoted) return m.reply('Balas Pesan ViewOnce')
        if (!m.quoted.viewOnce) return m.reply('Itu Bukan Pesan ViewOnce')
        let buffer = await m.quoted.download()
        let caption = m.quoted.caption || ''
        
        if (caption.toLowerCase().includes('×')) {
            return m.reply('Not allowed by user')
        }
        
        await conn.sendFile(m.chat, buffer, null, caption, m)
    } finally {
        conn.loading(m, conn, true)
    }
}
handler.help = ['read']
handler.tags = ['tools']
handler.command = /^(read|rvo|readviewonce)$/i
export default handler