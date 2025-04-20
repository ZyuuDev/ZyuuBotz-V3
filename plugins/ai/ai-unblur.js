import axios from "axios"
import uploadImage from "../../lib/uploadImage.js"

let handler = async (m, { conn, usedPreifix, command, text }) => {
    const q = m.quoted ? m.quoted : m
    const mime = (q.msg || q).mimetype || ''
    if (!mime) return m.reply('Fotonya Mana? Reply gambar atau upload')
    if (!/image\/(jpe?g|png)/.test(mime)) return m.reply(`Tipe ${mime} tidak didukung!`)
    try {
        await conn.loading(m, conn)
        const img = await q.download()
        const imgUrl = await uploadImage(img)
        const baseURL = global.config.APIs["rose"]
        const url = baseURL + '/image/unblur';
        const token =  global.config.APIKeys[baseURL];
        const payload = {
            init_image: imgUrl,
            pipeline: {
                bokeh: 'background_blur_low',
                color_enhance: 'prism-blend',
                background_enhance: 'shiba-strong-tensorrt',
                face_lifting: 'pinko_bigger_dataset-style',
                    face_enhance: 'recommender_entire_dataset',
            },
        }
        const response = await axios.post(url, payload, {
            headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
            },
        })
        const result = response.data
        if (!result.status) throw result
        await conn.sendFile(m.chat, result.result.images[0], 'unblur.jpg', "Success!", m)
    } finally {
        await conn.loading(m, conn, true)
    }
}

handler.help = ['unblur']
handler.tags = ['ai']
handler.command = /^(unblur|remini|hd(r)?)$/i
handler.limit = true
export default handler