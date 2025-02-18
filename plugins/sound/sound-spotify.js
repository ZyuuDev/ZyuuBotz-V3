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
    let audio = await toAudio(fs.readFileSync("./tmp/" + randomName), 'mp4')
    return audio
}

const cookies = [
    { name: "__Secure-1PAPISID", value: "Zu2p9n9nyYorUEJK/AOBH4VHCZTzadN9SG" },
    { name: "__Secure-1PSID", value: "g.a000swixZeey1nn8oNomZF2fssqCAaE--6Me_7pPzslBog2drHEsLdecO-zeEpzoE-yyfCk4dgACgYKAQcSARQSFQHGX2Mi1MqASXpFt5nVy9HyGTiC8xoVAUF8yKpw6RMEseFUoaawIPoZthwq0076" },
    { name: "__Secure-1PSIDCC", value: "AKEyXzWsHM-vIlTlZ34ZJD7Fs7GPgKEeU1kMv6jsVhbFzzaf99c9svisdSUBgugbb6U8Z26u" },
    { name: "__Secure-1PSIDTS", value: "sidts-CjIBmiPuTWM6FhLCEVDUOmO2S26kyfSguhRhzXepmK-ulpd8cm5144ERmrgU12uWrJwvQxAA" },
    { name: "__Secure-3PAPISID", value: "Zu2p9n9nyYorUEJK/AOBH4VHCZTzadN9SG" },
    { name: "__Secure-3PSID", value: "g.a000swixZeey1nn8oNomZF2fssqCAaE--6Me_7pPzslBog2drHEsf13zZxYDfs6nVZFpFKUZkAACgYKAcMSARQSFQHGX2Mi44dp9P-R-r0p21tLm79oERoVAUF8yKrlS2kR2lte8GPFzeSqTxP50076" },
    { name: "__Secure-3PSIDCC", value: "AKEyXzXd-DzCunqq-RcPD9Kw9a9yojCzvLticSQXumRS0KjgQhNymGAdy6CZ8zRCkMNX75Ew" },
    { name: "__Secure-3PSIDTS", value: "sidts-CjIBmiPuTWM6FhLCEVDUOmO2S26kyfSguhRhzXepmK-ulpd8cm5144ERmrgU12uWrJwvQxAA" },
    { name: "APISID", value: "SD99dKneqBAIz4Q9/AXu42hk90YI67SKgA" },
    { name: "GPS", value: "1" },
    { name: "HSID", value: "A5r6nMEkDufdfw2OD" },
    { name: "LOGIN_INFO", value: "AFmmF2swRQIgOweAzmKdFCR2_iF8lWd1betVKYRT1TSBWsw97g0xI-8CIQCkKNovcHwVJKVgls2oJSJtwDzpsY8VT3zYquGb-9IXNw:QUQ3MjNmelREUGVMeW1mTk5fUjBYTjNmdzI0eUZTMl9sMTNHdGE1QWotSGNvQkxiUVVNcWh0OGQzZHdyVUdBNnRJYjA3M3FZRDlCQXVDZE5kVV9JLUpKRkhpakY5cURaejcxZWktMnBBTTh0T1pFa0ZyeXJLWHJwZENQZ1R4Yno2ZWtWUGlqZzYyb1piZG5KWE1TSnVOOG1LUktDOVVWaU9B" },
    { name: "PREF", value: "f6=40000000&tz=Asia.Jakarta" },
    { name: "SAPISID", value: "Zu2p9n9nyYorUEJK/AOBH4VHCZTzadN9SG" },
    { name: "SID", value: "g.a000swixZeey1nn8oNomZF2fssqCAaE--6Me_7pPzslBog2drHEsjBESFAl9NCb8drYA7OgPLAACgYKAaESARQSFQHGX2Mi9UjtcY4nG6KnYHhLwHmqAhoVAUF8yKrztmL8yGMNZ_Q1VXj7WfCr0076" },
    { name: "SIDCC", value: "AKEyXzUXLQ9TwZT08BwP49m1eLPhXvsn9C8PMfVpIqJ0Uw6fw9rBj_mhs4rZ3Rmo2VkSwZCn" },
    { name: "SSID", value: "AKTzmqL1eH-FU77LS" },
];