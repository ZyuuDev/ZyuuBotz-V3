import axios from "axios"
let handler = async (m, { conn, usedPrefix, command, text }) => {
    try {
        if (!text) return m.reply(`Masukan nama material! \n\nContoh: \n${usedPrefix + command} Glaze Lily`)
        await conn.loading(m, conn)
        let { data } = await axios.get(API("https://genshin-db-api.vercel.app", "/api/v5/materials", { query: text }, false))
        if (!data || !data.name) return m.reply("Material tidak ditemukan!")
        let caption = `
Name: ${data.name}
Sort Rank: ${data.sortRank}
Category: ${data.category}
Type: ${data.typeText}

Description: _${data.description}_

Sources: 
${data.sources ? data.sources.join("\n") : "-"}
`.trim()
        conn.sendFile(m.chat, `https://enka.network/ui/${data.images.filename_icon}.png`, `${data.name}.jpg`, caption, m)
    } catch (e) {
        throw e
    } finally {
        await conn.loading(m, conn, true)
    }
}
handler.help = ["gimaterial"]
handler.tags = ["genshin"]
handler.command = /^((gi|genshin|genshinimpact)material|material(gi|genshin|genshinimpact))$/i
handler.limit = true
export default handler