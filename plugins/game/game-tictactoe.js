import TicTacToe from '../../lib/tictactoe.js'

let handler = async (m, { conn, args, usedPrefix, command, senderKey, text }) => {
    conn.tictactoe = conn.tictactoe ? conn.tictactoe : {}
    let myRoom = Object.values(conn.tictactoe).find(room => room.id.startsWith('tictactoe') && [room.game.playerX, room.game.playerO].includes(senderKey))

    const feature = args[0]?.toLowerCase()

    if (feature === 'delete' || feature === 'nyerah') {
        if (!myRoom) return m.reply('Kamu tidak sedang berada di dalam game.')
        if (myRoom.state === 'WAITING') {
            delete conn.tictactoe[myRoom.id]
            return m.reply('🏳️ Room berhasil dihapus.')
        } else if (myRoom.state === 'PLAYING') {
            // let the tictactoe_ans handle 'nyerah' if typed 
            m.reply(`Ketik *nyerah* untuk menyerah dari permainan.`)
            return
        }
    }

    if (feature === 'create') {
        if (myRoom) return m.reply('Kamu masih di dalam game')
        let roomName = text.replace(/create/i, '').trim()
        let room = {
            id: 'tictactoe-' + (+new Date),
            x: m.chat,
            o: '',
            game: new TicTacToe(senderKey, 'o'),
            state: 'WAITING'
        }
        if (roomName) room.name = roomName
        conn.tictactoe[room.id] = room
        return conn.textList(
            m.chat,
            `🎮 *TicTacToe Room Dibuat*\nMenunggu partner untuk bergabung...${roomName ? `\nNama Room: ${roomName}` : ''}`,
            false,
            [
                [`${usedPrefix + command} delete`, "1", "🏳️ Hapus Room\nBatalkan antrian pencarian partner"],
            ],
            m
        )
    }

    if (feature === 'join') {
        if (myRoom) return m.reply('Kamu masih di dalam game')
        let roomName = text.replace(/join/i, '').trim()
        let room = Object.values(conn.tictactoe).find(room => room.state === 'WAITING' && (roomName ? room.name === roomName : true))
        if (!room) return m.reply('Belum ada partner yang sedang menunggu game.' + (roomName ? ` (Room: ${roomName} tidak ditemukan)` : ''))
        
        m.reply('Partner ditemukan!')
        room.o = m.chat
        room.game.playerO = senderKey
        room.state = 'PLAYING'
        let arr = room.game.render().map(v => {
            return {
                X: '❌',
                O: '⭕',
                1: '1️⃣',
                2: '2️⃣',
                3: '3️⃣',
                4: '4️⃣',
                5: '5️⃣',
                6: '6️⃣',
                7: '7️⃣',
                8: '8️⃣',
                9: '9️⃣',
            }[v]
        })
        let str = `
Room ID: ${room.id}
${arr.slice(0, 3).join('')}
${arr.slice(3, 6).join('')}
${arr.slice(6).join('')}
Menunggu @${room.game.currentTurn.split('@')[0]}
`.trim()
        if (room.x !== room.o) await conn.textList(room.x, str, false, [["nyerah", "1", "🏳️ Nyerah\nMenyerah dari permainan saat ini"]], m, { mentions: conn.parseMention(str) })
        await conn.textList(room.o, str, false, [["nyerah", "1", "🏳️ Nyerah\nMenyerah dari permainan saat ini"]], m, { mentions: conn.parseMention(str) })
        return
    }

    // Default (no args)
    const lists = []
    let idx = 1
    
    if (myRoom) {
        if (myRoom.state === 'WAITING') {
            lists.push([`${usedPrefix + command} delete`, String(idx++), "🏳️ Hapus Room\nBatalkan antrian pencarian partner"])
        } else if (myRoom.state === 'PLAYING') {
            lists.push(["nyerah", String(idx++), "🏳️ Nyerah / Keluar\nMenyerah dari permainan saat ini"])
        }
        
        const statusText = `Status: *${myRoom.state}* | Bermain sebagai: *${myRoom.game.playerX === senderKey ? '❌' : '⭕'}*`
        return conn.textList(
            m.chat,
            `*❌⭕ TICTACTOE*\n\n${statusText}\n\n_Pilih menu di bawah:_`,
            false,
            lists,
            m
        )
    }

    // Not in game, check if there's any waiting room
    let waitingRooms = Object.values(conn.tictactoe).filter(room => room.state === 'WAITING')
    let roomListStr = waitingRooms.length > 0 ? `Terdapat *${waitingRooms.length}* room yang menunggu.` : `Belum ada room yang menunggu.`

    lists.push([`${usedPrefix + command} create`, String(idx++), "➕ Buat Room\nBuka room baru untuk partner bergabung"])
    if (waitingRooms.length > 0) {
        lists.push([`${usedPrefix + command} join`, String(idx++), "🙋‍♂️ Join Random\nBergabung ke room yang sedang menunggu"])
    }
    
    return conn.textList(
        m.chat,
        `*❌⭕ TICTACTOE*\n\n${roomListStr}\n\n*Cara bermain:*\n> Balas dengan angka 1-9 untuk mengisi kotak.\n\n_Pilih menu di bawah:_`,
        false,
        lists,
        m
    )
}

handler.help = ['tictactoe']
handler.tags = ['game']
handler.command = /^(tictactoe|t{3})$/
handler.game = true
export default handler