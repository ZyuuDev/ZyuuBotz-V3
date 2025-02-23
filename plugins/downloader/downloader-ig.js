import { Instagram } from "../../lib/scrape.js"
import axios from "axios"
let regex = /^https:\/\/www\.instagram\.com\/[a-zA-Z0-9-_\/?&=]+$/i
const ig = new Instagram()
let handler = async (m, { conn, args, usedPrefix, command }) => {
    try {
        if (!args[0]) return m.reply(`Masukan Urls!\n\nContoh:\n${usedPrefix + command} https://www.instagram.com/p/Cq8o8QZupaE/?igshid=YmMyMTA2M2Y=`)
        let isLink = args[0].match(regex)
        if (!isLink && !/instagram-download/i.test(command)) return m.reply("Itu bukan link instagram!")
        await conn.loading(m, conn)
        if (/instagram-download/i.test(command)) {
            await conn.sendFile(m.chat, args[0], "", "", m)
            return
        }
        let data
        if (/storie/i.test(args[0])) {
            let req = await axios.get(global.API("https://api.lolhuman.xyz", "/api/igstory/", args[0].replace(/http:\/\/|https:\/\//gi, "").split("/")[2], null, "apikey"))
            data = await (req.data.result)
        } else {
            data = await ig.download(args[0])
            data = data.url.map((v) => v.url)
        }
        if (!data.length > 1) return m.reply("Terjadi error saat mendownload video, silahkan coba lagi nanti atau gunakan link lain.")
        if (data.length > 1) {
            let list = data.map((v, i) => {
                return [`${usedPrefix}instagram-download ${v}`, (i + 1).toString(), (i + 1).toString()]
            })
            await conn.textList(m.chat, `Terdapat *${data.length} Result* \nSilahkan Mana Result Yang Ingin Kamu Download.`, data[0], list, m, { noList: true })
        } else {
            await conn.sendFile(m.chat, data[0], '', '', m)
        }
    } catch (e) {
        console.error(e)
        m.reply("Terjadi error saat mendownload video, silahkan coba lagi nanti atau gunakan link lain.")
    } finally {
        await conn.loading(m, conn, true)
    }
}
handler.help = ['instagram']
handler.tags = ['downloader']
handler.command = /^(instagram(mp4|dl|-download)?|ig(mp4|dl)?)$/i
handler.limit = true
export default handler
