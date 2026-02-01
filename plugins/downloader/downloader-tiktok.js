import { fetchData } from "../../lib/func.js"
import { toAudio } from "../../lib/converter.js"
const regex = /https:\/\/(www\.)?tiktok\.com\/(@[^\/]+\/(video|photo)\/\d+|\w+\/\d+|\w+)|https:\/\/(vt|vm)\.tiktok\.com\/\w+/i

const handler = async (m, { conn, usedPrefix, command, text }) => {
  try {
    if (!text) return m.reply(`Masukan link tiktok! \n\nContoh: \n${usedPrefix + command} https://vt.tiktok.com/ZSFxYcCdr/`)
    const isLink = text.match(regex)?.[0]
    if (!isLink && !/tiktok-imgdl/i.test(command)) return m.reply("Itu bukan link tiktok!")
    await conn.loading(m, conn)
    if (/tiktok-imgdl/i.test(command)) return await conn.sendFile(m.chat, text, "", "", m)
    const { data } = await fetchData(global.API("ryhar", "/downloader/tiktok", { url: isLink }, "apikey"))
    if (data?.images) {
      if (data.images.length > 1) {
        const list = data.images.map((v, i) => {
          return [`${usedPrefix}tiktok-imgdl ${v}`, (i + 1).toString(), (i + 1).toString()]
        })
        await conn.textList(m.chat, `Terdapat *${data.images.length} Hasil* \nSilahkan pilih mana foto yang mau kamu Download!`, data.images[0], list, m, { noList: true })
      } else {
        await conn.sendFile(m.chat, data.images[0], "", "", m)
      }
    } else {
      const download = await conn.getFile(data.play)
      const vid = await conn.sendFile(m.chat, download.data, "", `*Tiktok Downloader*\n\nNickname : ${data.author.nickname} \nDuration : ${data.duration} \n\n${data.title}`.trim(), m)
      const audio = await toAudio(download.data)
      await conn.sendFile(m.chat, audio.data, "", "", vid, false, { mimetype: "audio/mpeg" })
    }
  } catch (e) {
    console.error(e)
    m.reply("Terjadi error saat mendownload video, silahkan coba lagi nanti atau gunakan link lain.")
  } finally {
    await conn.loading(m, conn, true)
  }
}
handler.help = ["tiktok"]
handler.tags = ["downloader"]
handler.command = /^(tiktok-imgdl|tiktok(mp4|slide|foto|video)?|tt(mp4|slide|foto|video)?)$/i
handler.limit = true
handler.onlyprem = true
export default handler
