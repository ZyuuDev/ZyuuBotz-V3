import moment from 'moment-timezone'

export async function before(m) {
    if (m.isBaileys && m.fromMe) return

    const user = global.db.data.users
    const data = Object.keys(user).filter((x) => user[x].premium && user[x].premiumTime != 0)
    const now = Date.now()

    for (const key of data) {
        const remainingTime = user[key].premiumTime - now
        const time = moment(remainingTime).format('HH:mm:ss')

        if (remainingTime < 86400000 && user[key].notifExpired == false) {
            user[key].notifExpired = true
            await conn.reply(key, `Waktu expired premium kamu, tinggal *${time}* lagi..\n\n_jika ingin memperpanjang expired, silahkan ketik *#perpanjang premium*_`, null) 
        }

        if (remainingTime > 86400000 && user[key].notifExpired == true) {
            user[key].notifExpired = false
        }
    }
}