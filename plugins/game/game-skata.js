import { sKata } from '../../lib/sambung-kata.js'

let handler = async (m, { conn, text, isPrems, isROwner, usedPrefix, command, senderKey }) => {
    conn.skata = conn.skata ? conn.skata : {}
    let id = m.chat
    let room_all = Object.values(conn.skata).find(room => room.id !== id && room.player.includes(senderKey))
    if (room_all) return m.reply(`Kamu sedang bermain sambung kata di chat lain, selesaikan game kamu terlebih dahulu`)

    if (id in conn.skata) {
        let room = conn.skata[id]
        let member = room.player
        if (room.status == 'play') {
            if (!room.waktu._destroyed && !room.diam) return conn.reply(m.chat, `Hii @${senderKey.split`@`[0]}, Masih ada game berlangsung di chat ini\nTunggu hingga game berakhir\nLalu ikut bergabung`, room.chat, { contextInfo: { mentionedJid: [senderKey] } })
            delete conn.skata[id]
            return
        }
        if (text == 'start' && room.status == 'wait') {
            if (!member.includes(senderKey)) return m.reply('Kamu belum ikut')
            if (member.length < 2) return m.reply(`Minimal 2 orang`)
            clearTimeout(room.waktu_list)
            room.waktu_list = null
            room.curr = member[0]
            room.status = 'play'
            room.chat = await conn.reply(m.chat, `Saatnya @${member[0].split`@`[0]}\nMulai : *${(room.kata).toUpperCase()}*\n*${room.filter(room.kata).toUpperCase()}... ?*\n*Reply untuk menjawab!*\n"nyerah" untuk menyerah\nTotal: ${member.length} Player`, m, { contextInfo: { mentionedJid: member } })
            room.win_point = 100
            for (let i of room.player) {
                let user = global.db.data.users[i]
                if (!('skata' in user)) user.skata = 0
            }
            room.waktu = setTimeout(() => {
                conn.reply(m.chat, `Waktu jawab habis\n@${room.curr.split`@`[0]} tereliminasi`, room.chat, { contextInfo: { mentionedJid: member } }).then(_ => {
                    room.eliminated.push(room.curr)
                    let index = member.indexOf(room.curr)
                    member.splice(index, 1)
                    if (index >= member.length) room.curr = member[0]
                    else room.curr = member[index]
                    if (member.length == 1 && room.status == 'play') {
                        global.db.data.users[member[0]].exp += room.win_point
                        conn.reply(m.chat, `@${member[0].split`@`[0]} Menang\n+${room.win_point}XP`, room.chat, { contextInfo: { mentionedJid: member } }).then(_ => {
                            delete conn.skata[id]
                            return !0
                        })
                        return
                    }
                    room.diam = true
                    room.new = true
                    let who = room.curr
                    conn.preSudo('nextkata', who, m).then(async _ => {
                        conn.ev.emit('messages.upsert', _)
                    })
                })
            }, 45000)

        } else if (room.status == 'wait') {
            if (member.includes(senderKey)) return m.reply(`Kamu sudah ikut di list`)
            member.push(senderKey)
            clearTimeout(room.waktu_list)
            room.waktu_list = setTimeout(() => {
                conn.reply(m.chat, `Sambung kata tidak dimulai (Cancel)`, room.chat).then(() => { delete conn.skata[id] })
            }, 120000)
            const playerList = member.map((v, i) => `${i + 1}. @${v.split`@`[0]}`).join('\n')
            const caption = `📝 *Daftar Player Sambung Kata*\n\n${playerList}\n\nSambung kata akan dimainkan sesuai urutan player ( *Bergiliran* )\nDan hanya bisa dimainkan oleh player yang terdaftar`
            const prefix = usedPrefix + command
            const list = [
                [`${prefix}`, "1", "Join Game\nBergabung ke dalam permainan"],
                [`${prefix} start`, "2", "Start Game\nMulai permainan (min 2 pemain)"],
            ]
            room.chat = await conn.textList(m.chat, caption, false, list, m, { contextInfo: { mentionedJid: conn.parseMention(playerList) } })
        }
    } else {
        let kata = await genKata()
        conn.skata[id] = {
            id,
            player: [],
            status: 'wait',
            eliminated: [],
            basi: [],
            diam: false,
            win_point: 0,
            curr: '',
            kata,
            filter,
            genKata,
            chat: null,
            waktu: false
        }
        let room = conn.skata[id]
        room.player.push(senderKey)

        const prefix = usedPrefix + command
        const caption = `🔤 *Kata Bersambung* 🔤\n\nPermainan menyambung kata dari akhiran kata sebelumnya.\n\n📏 *Peraturan:*\n• Jawaban merupakan kata dasar (tanpa imbuhan/spasi)\n• Pemain yang bertahan menang dan mendapatkan XP\n• Waktu menjawab: 30 detik per giliran\n\n_${room.player.length}/2+ pemain bergabung_`
        const list = [
            [`${prefix}`, "1", "Join Game\nBergabung ke dalam permainan"],
            [`${prefix} start`, "2", "Start Game\nMulai permainan (min 2 pemain)"],
        ]
        room.chat = await conn.textList(m.chat, caption, false, list, m)

        room.waktu_list = setTimeout(() => {
            conn.reply(m.chat, `Sambung kata tidak dimulai (Cancel)`, room.chat).then(() => { delete conn.skata[id] })
        }, 120000)
    }
}
handler.help = ['sambungkata']
handler.tags = ['game']
handler.command = /^s(ambung)?kata$/i
handler.group = true
handler.game = true
export default handler

async function genKata() {
    let json = await sKata()
    let result = json.kata
    while (result.length < 3 || result.length > 7) {
        json = await sKata()
        result = json.kata
    }
    return result
}

function filter(text) {
    let mati = ["q", "w", "r", "t", "y", "p", "s", "d", "f", "g", "h", "j", "k", "l", "z", "x", "c", "v", "b", "n", "m"]
    let misah
    if (text.length < 3) return text
    if (/([qwrtypsdfghjklzxcvbnm][qwrtypsdfhjklzxcvbnm])$/.test(text)) {
        let mid = /([qwrtypsdfhjklzxcvbnm])$/.exec(text)[0]
        return mid
    }
    if (/([qwrtypsdfghjklzxcvbnm][aiueo]ng)$/.test(text)) {
        let mid = /([qwrtypsdfghjklzxcvbnm][aiueo]ng)$/.exec(text)[0]
        return mid
    }
    else if (/([aiueo][aiueo]([qwrtypsdfghjklzxcvbnm]|ng)?)$/i.test(text)) {
        if (/(ng)$/i.test(text)) return text.substring(text.length - 3)
        else if (/([qwrtypsdfghjklzxcvbnm])$/i.test(text)) return text.substring(text.length - 2)
        else return text.substring(text.length - 1)
    }
    else if (/n[gy]([aiueo]([qwrtypsdfghjklzxcvbnm])?)$/.test(text)) {
        let nyenye = /n[gy]/i.exec(text)[0]
        misah = text.split(nyenye)
        return nyenye + misah[misah.length - 1]
    }
    else {
        let res = Array.from(text).filter(v => mati.includes(v))
        let resu = res[res.length - 1]
        for (let huruf of mati) {
            if (text.endsWith(huruf)) {
                resu = res[res.length - 2]
            }
        }
        misah = text.split(resu)
        if (text.endsWith(resu)) {
            return resu + misah[misah.length - 2] + resu
        }
        return resu + misah[misah.length - 1]
    }
}