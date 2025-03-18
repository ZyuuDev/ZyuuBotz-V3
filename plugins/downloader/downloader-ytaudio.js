import ytdl from '@distube/ytdl-core'
import { toAudio } from '../../lib/converter.js'
import fs from 'fs'
import sharp from "sharp"

let regex = /https:\/\/(www\.)?(youtube\.com\/watch\?v=|youtu\.be\/)[\w-]+(\?[\w=&-]+)?|https:\/\/(?:www\.)?youtube\.com\/(?:shorts|watch)\/[a-zA-Z0-9_-]+(?:\?si=[a-zA-Z0-9_-]+)?/i

let handler = async (m, { conn, args, command, usedPrefix }) => {
    try {
        if (!conn.youtube) conn.youtube = {}
        if (!args[0]) return m.reply(`Masukan Link Youtube!\n\nContoh :\n${usedPrefix + command} https://youtu.be/Wky7Gz_5CZs`)
        let isLink = args[0].match(regex)
        if (!isLink) return m.reply("Itu bukan link youtube!")
        if (typeof conn.youtube[m.sender] !== "undefined") return m.reply("Kamu masih download!")
        await conn.loading(m, conn)
        conn.youtube[m.sender] = "loading"
        let agent = ytdl.createAgent(cookies)
        let { videoDetails } = await ytdl.getInfo(args[0], { agent })
        let caption = `
*Youtube Audio Downloader*

❏ Title : ${videoDetails.title}
❏ View : ${toRupiah(videoDetails.viewCount)}
❏ Category : ${videoDetails.category}
❏ Author : ${videoDetails.ownerChannelName}
`.trim()
        let thumbnail = (await conn.getFile(videoDetails.thumbnails.reverse()[0].url)).data
        let filename = "./tmp/" + Date.now() + ".jpg"
        await sharp(thumbnail).toFormat('jpeg').toFile(filename)
        
        let chat = await conn.adReply(m.chat, caption, videoDetails.title, null, filename, args[0], m)
        let audio = await getAudio(args[0])
        let sizeMB = audio.byteLength / (1024 * 1024)
        if (sizeMB > 50000) return m.reply("Size audio terlalu besar!")
        await conn.sendFile(m.chat, audio, null, null, chat, false, { mimetype: "audio/mpeg" })
    } finally {
        await conn.loading(m, conn, true)
        delete conn.youtube[m.sender]
    }
}
handler.help = ['ytmp3']
handler.tags = ['downloader']
handler.command = /^(yt(mp3|audio)|youtube(mp3|audio))$/i
handler.limit = true
export default handler

async function getAudio(url) {
    let randomName = new Date() * 1 + '.mp4'
    let agent = ytdl.createAgent(cookies)
    let stream = ytdl(url, {
        filter: (info) => (info.itag == 22 || info.itag == 18),
        agent
    }).pipe(fs.createWriteStream(`./tmp/${randomName}`))
    await new Promise((resolve, reject) => {
        stream.on('error', reject)
        stream.on('finish', resolve)
    })
    let audio = await toAudio(fs.readFileSync("./tmp/" + randomName))
    return audio.data
}

let getRandom = (ext) => {
    return `${Math.floor(Math.random() * 10000)}${ext}`
}

let toRupiah = number => parseInt(number).toLocaleString().replace(/,/g, ".")

const cookies = [
    { name: "__Secure-1PAPISID", value: "QFd4gI3I3y-I6FEL/A-SXpFgk2vhrSvG3m" },
    { name: "__Secure-1PSID", value: "g.a000uQixZXyXxBeBR1IU4-c5oF84B5UKJxnH8ykpCFeIuhQ7OTgk8iEnRDzBx_-ka8TWy6x4NAACgYKAQ4SARQSFQHGX2Mit6NZY9OsgQkTlzooqxh_hxoVAUF8yKo-6JvA9yXdnFjv61mn3idb0076" },
    { name: "__Secure-1PSIDCC", value: "AKEyXzUNzDjdwuS4aNPaYm4dchWcj6pHtOMT5IPYVd6i8R2WxX4Av3JoaMaqtBojfzR-G_NvBg" },
    { name: "__Secure-1PSIDTS", value: "sidts-CjIBEJ3XV9vWm98DhgUg_Wdp6xuX-yGr4gmHJWXR6ru0fNnlJh7puyQL_gzpLANJMLnIWRAA" },
    { name: "__Secure-3PAPISID", value: "QFd4gI3I3y-I6FEL/A-SXpFgk2vhrSvG3m" },
    { name: "__Secure-3PSID", value: "g.a000uQixZXyXxBeBR1IU4-c5oF84B5UKJxnH8ykpCFeIuhQ7OTgkiJNc1n2vQg0DnzBqXJSbOwACgYKAX0SARQSFQHGX2MiPJlalIAodNA2mAB9bgCwAhoVAUF8yKoFYR-3qrf_fjHmNG4QjpRX0076" },
    { name: "__Secure-3PSIDCC", value: "AKEyXzWctmsfTkAC5d1Qq5mWpxZyNQ0ZvzsJWCloYlT1nQcZnvUJ0NIl2i9dUbhc0-AK8pOO" },
    { name: "__Secure-3PSIDTS", value: "sidts-CjIBEJ3XV9vWm98DhgUg_Wdp6xuX-yGr4gmHJWXR6ru0fNnlJh7puyQL_gzpLANJMLnIWRAA" },
    { name: "APISID", value: "ipVtATCvytVLYyEz/AH8lpVpOle_ifJFHu" },
    { name: "GPS", value: "1" },
    { name: "HSID", value: "AOHv-EPPZF4RpVrld" },
    { name: "LOGIN_INFO", value: "AFmmF2swRAIgRk3oMYXGChG5l4Hq69IUGE0gqrnbMYD9PrGrpt251OgCIHuZhy6iKr3eoC6AGOYJmVXifuUHwWibsMxqcYc8NZoC:QUQ3MjNmd18yNnZ1Y1pQaVo1UkFpMDVKcVQ1cmNTQnhLck1fUVliVFRvNWs3bE9zRzFJeFlnNXNEck9uX0trMTZ4UENzYWdLaTRZTVY5aVF0TFdLTXdNNWZLeElsWXpreEt0aVE5ak03VjR1ZzRkblZWdElEQTVJQnd2MjJ5bDhrMS1MZ1JiZzdLZnFKbXZhWUJJc1VQeHVHLVgtZXdQQ3d3" },
    { name: "PREF", value: "f6=40000000&tz=Asia.Jakarta" },
    { name: "SAPISID", value: "QFd4gI3I3y-I6FEL/A-SXpFgk2vhrSvG3m" },
    { name: "SID", value: "g.a000uQixZXyXxBeBR1IU4-c5oF84B5UKJxnH8ykpCFeIuhQ7OTgkdCxrMoqchtEvV3PRghKwhwACgYKAcMSARQSFQHGX2MiJMPKiRr49iiachaAI1BGjxoVAUF8yKoBmsGctLR2SDyIKMea6JZp0076" },
    { name: "SIDCC", value: "AKEyXzWm2_TwfxJEIGq_kW1s4OACUa1GD0jC99Njd3XQN3B3nB9jocVxh7Jo3nPECJnqzWN-pA" },
    { name: "SSID", value: "AthA4d8Gw7w5daMnr" },
]