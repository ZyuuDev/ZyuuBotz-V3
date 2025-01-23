import { SpotifyAPI } from '../lib/spotify.js'
import fs from "fs"
import axios from "axios"
import cheerio from "cheerio"
import FormData from "form-data"

let handler = async (m, { conn, text, usedPrefix, command, isPrems }) => {
    try {
        if (!text) return m.reply(`Masukan judul lagu atau link spotify! \n\nContoh : \n${usedPrefix + command} rewrite the star \n${usedPrefix + command} https://open.spotify.com/track/65fpYBrI8o2cfrwf2US4gq`)
        await global.loading(m, conn)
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
            let audio = await spotifyAudio(text)
            await conn.sendFile(m.chat, audio.music, null, null, chat, false, { mimetype: "audio/mpeg" })
        } else {
            let spotify = await SpotifyAPI()
            let { tracks } = await spotify.trackSearch(text)
            let hwaifu = JSON.parse(fs.readFileSync('./json/hwaifu.json', 'utf-8'))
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
        await global.loading(m, conn, true)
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


var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};

// ? Scrape
/**
 * Scraped By Kaviaann
 * Protected By MIT LICENSE
 * Whoever caught removing wm will be sued
 * @description Any Request? Contact me : vielynian@gmail.com
 * @author Kaviaann 2024
 * @copyright https://whatsapp.com/channel/0029Vac0YNgAjPXNKPXCvE2e
 */
async function spotifyAudio(url) {
    return __awaiter(this, void 0, void 0, function* () {
        return new Promise((resolve, reject) => __awaiter(this, void 0, void 0, function* () {
            try {
                const a = cheerio.load((yield axios.get("https://spotifymate.com/en", {
                    headers: {
                        cookie: "session_data=o8079end5j9oslm5a7bou84rqc;",
                        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Safari/537.36",
                    },
                })).data);
                const b = {
                    name: a("form#get_video").find('input[type="hidden"]').attr("name") || "",
                    value: a("form#get_video").find('input[type="hidden"]').attr("value") || "",
                };
                const d = new FormData();
                d.append("url", url);
                d.append(b.name, b.value);
                let s = yield axios.post("https://spotifymate.com/action", d, {
                    headers: Object.assign(Object.assign({ origin: "https://spotifymate.com/en" }, d.getHeaders()), { cookie: "session_data=o8079end5j9oslm5a7bou84rqc;", "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Safari/537.36" }),
                });
                if (s.statusText !== "OK")
                    return reject("Fail Fetching");
                const c = cheerio.load(s.data);
                const e = {
                    title: c(".dlvideos").find('h3[itemprop="name"]').text().trim(),
                    author: c(".dlvideos")
                        .find(".spotifymate-downloader-middle > p > span")
                        .text()
                        .trim(),
                    thumbnail: c(".dlvideos").find("img").attr("src") || "",
                    cover: c(".dlvideos")
                        .find(".spotifymate-downloader-right")
                        .find("#none")
                        .eq(1)
                        .find("a")
                        .attr("href") ||
                        c(".dlvideos")
                            .find(".spotifymate-downloader-right")
                            .find("#pop")
                            .eq(1)
                            .find("a")
                            .attr("href") ||
                        "",
                    music: c(".dlvideos")
                        .find(".spotifymate-downloader-right")
                        .find("#none")
                        .eq(0)
                        .find("a")
                        .attr("href") ||
                        c(".dlvideos")
                            .find(".spotifymate-downloader-right")
                            .find("#pop")
                            .eq(0)
                            .find("a")
                            .attr("href") ||
                        "",
                    link: url,
                };
                resolve(e);
            }
            catch (e) {
                reject(e);
            }
        }));
    });
}