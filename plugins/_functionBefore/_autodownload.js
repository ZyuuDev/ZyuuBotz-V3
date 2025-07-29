import axios from "axios"
import { Instagram } from "../../lib/scrape.js"
const ig = new Instagram()
export async function before(m, { conn, senderKey }) {
    let user = global.db.data.users[senderKey]
    let chat = global.db.data.chats[m.chat]

    if (!senderKey.endsWith('s.whatsapp.net') || !m.isGroup || !m.text || chat.mute || chat.isBanned || user.banned || m.fromMe) return
    if (m.text.startsWith('=>') || m.text.startsWith('>') || m.text.startsWith('.') || m.text.startsWith('#') || m.text.startsWith('!') || m.text.startsWith('/') || m.text.startsWith('\/')) return

    let text = m.text.replace(/\n+/g, ' ')
    if ((chat.autodownload || user.autodownload) && text.match(regex)) {
        this.autodownload = this.autodownload || {}
        let link = text.match(regex)[0]

        if (/^http(s)?:\/\/(www|v(t|m)).tiktok.com\/[-a-zA-Z0-9@:%._+~#=]/i.test(link)) {
            if (!(senderKey in this.autodownload)) {
                try {
                    this.autodownload[senderKey] = true
                    this.readAndComposing(m)
                    await conn.loading(m, conn)
                    let { data } = await tiktok(link)
                    if (data.images) {
                        await this.sendFile(m.chat, data.images[0], false, link, m)
                    } else {
                        await this.sendFile(m.chat, data.play, false, link, m)
                    }
                } catch (e){
                    return !0
                } finally {
                    await conn.loading(m, conn, true)
                    delete this.autodownload[senderKey]
                }
            }
        }

        if (/^http(s)?:\/\/(www)?.instagram.com\/(p|reel|v)\/[-a-zA-Z0-9@:%._+~#=]|https:\/\/(www\.)?instagram\.com\/[A-Za-z0-9._%+-]+(\/[A-Za-z0-9._%+-]+)*(\/\?[A-Za-z0-9=&._%+-]*)?/i.test(link)) {
            if (!(senderKey in this.autodownload)) {
                try {
                    this.autodownload[senderKey] = true
                    this.readAndComposing(m)
                    await conn.loading(m, conn)
                    let media = await ig.download(link)
                    await this.sendFile(m.chat, media.url[0].url, false, link, m)
                } catch {
                    return !0
                } finally {
                    await conn.loading(m, conn, true)
                    delete this.autodownload[senderKey]
                }
            }
        }

    }
    return !0
}

async function tiktok(url) {
    let res = await axios.post('https://www.tikwm.com/api', {}, {
        params: {
            url, hd: 1
        }
    })
    return res.data
}

const regex = /(https?:\/\/(?:www\.|(?!www))[^\s\.]+\.[^\s]{2,}|www\.[^\s]+\.[^\s]{2,})/gi
const delay = time => new Promise(res => setTimeout(res, time))