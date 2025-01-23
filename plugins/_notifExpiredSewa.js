import moment from 'moment-timezone'

export async function before(m) {
    if (m.isBaileys && m.fromMe) return

    const chat = global.db.data.chats
    const data = Object.keys(chat).filter((x) => chat[x].expired != 0)
    const now = Date.now()

    for (const key of data) {
        const remainingTime = chat[key].expired - now
        const time = moment(remainingTime).format('HH:mm:ss')

        if (remainingTime < 86400000 && chat[key].notifExpired == false) {
            chat[key].notifExpired = true
            await conn.reply(key, `Waktu expired premium kamu, tinggal *${time}* lagi..\n\n_jika ingin memperpanjang expired, silahkan ketik *#perpanjang premium*_`, null) 
        }

        if (remainingTime > 86400000 && chat[key].notifExpired == true) {
            chat[key].notifExpired = false
        }
    }
}