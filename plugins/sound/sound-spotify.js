import { SpotifyAPI } from '../../lib/spotify.js'
import fs from "fs"
import { toAudio } from '../../lib/converter.js'
import ytdl from '@distube/ytdl-core'
import { ytSearch } from "../../lib/scrape.js"

let handler = async (m, { conn, text, usedPrefix, command, isPrems }) => {
    try {
        if (!text) return m.reply(`Masukan judul lagu atau link spotify! \n\nContoh : \n${usedPrefix + command} rewrite the star \n${usedPrefix + command} https://open.spotify.com/track/65fpYBrI8o2cfrwf2US4gq`)
        await conn.loading(m, conn)
        if (/http(s)?:\/\/open.spotify.com\/track\/[-a-zA-Z0-9]/i.test(text)) {
            let input = text.replace('https://', '').split('/')[2]
            let spotify = await SpotifyAPI()
            let { popularity, id, duration_ms, name, artists, album } = await spotify.getTracks(input)
            let caption = `
_*${name}*_

Artist : ${artists[0].name}
Duration : ${convertMsToMinSec(duration_ms)}
Popularity : ${popularity}
Id : ${id}

Album Info :
• Name : ${album.name}
• Release : ${album.release_date}
• Id : ${album.id}
`.trim()
            let chat = await conn.sendFile(m.chat, 'https://external-content.duckduckgo.com/iu/?u=' + album.images[0].url, false, caption, m, false, false, { smlcap: true, except: [id, album.id] })
            let audio = await getAudio(`${name} - ${artists[0].name}`)
            await conn.sendFile(m.chat, audio.data, null, null, chat, false, { mimetype: "audio/mpeg" })
        } else {
            let spotify = await SpotifyAPI()
            let { tracks } = await spotify.trackSearch(text)
            let list = tracks.items.map((v, i) => {
                return [`${usedPrefix + command} ${v.external_urls.spotify}`, (i + 1).toString(), `${v.name} \nArtist By ${v.artists[0].name}`]
            })
            await conn.textList(m.chat, `Terdapat *${tracks.items.length} Hasil* \nSilahkan pilih lagu yang kamu mau!`, false, list, m, {
                contextInfo: {
                    externalAdReply: {
                        showAdAttribution: false,
                        mediaType: 1,
                        title: tracks.items[0].name,
                        body: `Artist By ${tracks.items[0].artists[0].name}`,
                        thumbnail: (await conn.getFile("https://external-content.duckduckgo.com/iu/?u=" + tracks.items[0].album.images[0].url)).data,
                        renderLargerThumbnail: true,
                        mediaUrl: tracks.items[0].external_urls.spotify,
                        sourceUrl: tracks.items[0].external_urls.spotify
                    }
                }
            })
        }
    } finally {
        await conn.loading(m, conn, true)
    }
}
handler.help = ['spotify']
handler.tags = ['sound']
handler.command = /^spotify$/i
handler.onlyprem = true
handler.limit = true
export default handler

function convertMsToMinSec(ms) {
    let seconds = Math.floor(ms / 1000)
    let minutes = Math.floor(seconds / 60)
    let remainingSeconds = seconds % 60
    return `${minutes}:${remainingSeconds}`
}

async function getAudio(text) {
    let { url } = (await ytSearch(text))[0]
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
    return audio
}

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