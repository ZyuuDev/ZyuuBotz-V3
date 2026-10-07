import { unlinkSync, readFileSync } from 'fs'
import { join } from 'path'
import { exec } from 'child_process'

const timeRegex = /^(\d{1,2}:)?\d{1,2}:\d{1,2}(\.\d+)?$|^\d+(\.\d+)?$/

let handler = async (m, { conn, __dirname, args, usedPrefix, command }) => {
    try {
        let q = m.quoted ? m.quoted: m
        let mime = (q.msg || q).mimetype || ''
        if (!/audio/.test(mime)) return m.reply(`Balas vn/audio yang ingin diubah dengan caption *${usedPrefix + command}*`)
        if (!args[0] || !args[1]) return m.reply(`example: ${usedPrefix + command} 00:00:30 00:00:30`)
        if (!timeRegex.test(args[0]) || !timeRegex.test(args[1])) return m.reply(`Format waktu tidak valid!\nContoh: ${usedPrefix + command} 00:00:10 00:00:20`)
        await conn.loading(m, conn)
        let ran = `${Date.now()}-${Math.floor(Math.random() * 10000)}.mp3`
        let filename = join(__dirname, '../tmp/' + ran)
        let media = await q.download(true)
        exec(`ffmpeg -y -ss ${args[0]} -i "${media}" -t ${args[1]} "${filename}"`, async (err) => {
            try { unlinkSync(media) } catch (e) {}
            if (err) return m.reply(`_*Error!*_`)
            let buff = readFileSync(filename)
            await conn.sendFile(m.chat, buff, ran, null, m, false, {
                mimetype: 'audio/mpeg'
            })
            try { unlinkSync(filename) } catch (e) {}
        })
    } finally {
        await conn.loading(m, conn, true)
    }
}
handler.help = ['cutaudio']
handler.tags = ['audio']
handler.command = /^(potong(audio|mp3)|cut(audio|mp3))$/i

export default handler