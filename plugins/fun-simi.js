import chatsimsimi from 'chats-simsimi'

let handler = async (m, { conn, text }) => {
    let res = await chatsimsimi(text, 'id')
    console.log(res)
    //await m.reply(res)
}
handler.help = ['simi']
handler.tags = ['fun']
handler.command = /^(simi)$/i
handler.limit = true
handler.onlyprem = true
export default handler