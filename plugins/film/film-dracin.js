import { fetchData, getAdReply } from "../../lib/func.js"

const handler = async (m, { conn, usedPrefix, command, text, isPrems }) => {
  switch (command) {
    case "dracin": {
      try {
        await conn.loading(m, conn)
        if (!text) return m.reply(`Masukan nama film yang kamu cari! \n\nContoh: \n${usedPrefix + command} nenek kramat`)
        const { result } = await fetchData(global.API("ryhar", "/api/internet/dramabox/search", { q: text }, "apikey"))
        if (!result.length) return m.reply("Tidak ada hasil!")
        const list = result.map((v, i) => {
          return [`${usedPrefix}dracin-detail ${v.bookId}`, (i + 1).toString(), `*${v.bookName}* \nProtagonist : ${v.protagonist.join(", ")}\nTag Name : ${v.tagNames.join(", ")}\nIntroduction :_${v.introduction}_`]
        })
        const thumbnail = result[0].cover
        const contextInfo = await getAdReply(conn, result[0].bookName, result[0].introduction, thumbnail, null, null)
        await conn.textList(m.chat, `Terdapat *${result.length} Result* \nSilahkan pilih Film yang kamu cari!`, false, list, m, {
          ...contextInfo,
        })
      } finally {
        await conn.loading(m, conn, true)
      }
      break
    }

    case "dracin-detail": {
      try {
        await conn.loading(m, conn)
        if (!text) return m.reply(`Masukan Book ID! \n\nContoh: \n${usedPrefix + command} bookId`)
        if (!conn.dracin) conn.dracin = {}
        let result
        if (conn.dracin[text]) {
          result = conn.dracin[text]
        } else {
          const req = await fetchData(global.API("ryhar", "/api/internet/dramabox/allepisode", { bookId: text }, "apikey"))
          result = req.result
          if (!result.length) return m.reply("Tidak dapat menemukan data!, cek kembali book id kamu!")
          conn.dracin[text] = result
        }

        if (!result.length) return m.reply("Tidak dapat menemukan data!, cek kembali book id kamu!")

        const list = result.map((v, i) => {
          return [`${usedPrefix}dracin-episode ${text}|${v.chapterId}`, (i + 1).toString(), `*${v.chapterName}* \n${v.senseRightsLoadInfo.desc}`]
        })
        const thumbnail = result[0].chapterImg
        const contextInfo = await getAdReply(conn, result[0].chapterName, result[0].senseRightsLoadInfo.desc, thumbnail, null, null)
        await conn.textList(m.chat, `Terdapat *${result.length} Episode* \nSilahkan pilih Episode mana yang kamu cari!`, false, list, m, {
          ...contextInfo,
        })
      } finally {
        await conn.loading(m, conn, true)
      }
      break
    }

    case "dracin-episode": {
      try {
        await conn.loading(m, conn)
        const [bookId, chapterId] = text.split("|")
        if (!bookId) return m.reply(`Masukan Chapter ID! \n\nContoh: \n${usedPrefix + command} bookId|chapterId`)
        if (!conn.dracin) conn.dracin = {}
        let result
        if (conn.dracin[bookId]) {
          result = conn.dracin[bookId]
        } else {
          const req = await fetchData(global.API("ryhar", "/api/internet/dramabox/allepisode", { bookId: bookId }, "apikey"))
          result = req.result
          if (!result.length) return m.reply("Tidak dapat menemukan data!, cek kembali book id kamu!")
          conn.dracin[bookId] = result
        }

        if (!result.length) return m.reply("Tidak dapat menemukan data!, cek kembali book id kamu!")

        const episode = result.find((v) => v.chapterId == chapterId)
        if (!episode) return m.reply("Tidak dapat menemukan data!, cek kembali chapter id kamu!")
        const list = episode.cdnList[0].videoPathList.map((v, i) => {
          return [`${usedPrefix}dracin-download ${bookId}|${chapterId}|${v.quality}`, (i + 1).toString(), `Download Resolusi ${v.quality}`]
        })

        const thumbnail = episode.chapterImg
        const contextInfo = await getAdReply(conn, episode.chapterName, episode.senseRightsLoadInfo.desc, thumbnail, null, null)
        await conn.textList(m.chat, `*${episode.chapterName}* \n${episode.senseRightsLoadInfo.desc} \nTerdapat *${episode.cdnList[0].videoPathList.length} Resolusi* \nSilahkan pilih Resolusi mana yang kamu cari!`, false, list, m, {
          ...contextInfo,
        })
      } finally {
        await conn.loading(m, conn, true)
      }
      break
    }

    case "dracin-download": {
      try {
        await conn.loading(m, conn)
        const [bookId, chapterId, quality] = text.split("|")
        if (!bookId) return m.reply(`Masukan Chapter ID! \n\nContoh: \n${usedPrefix + command} bookId|chapterId|quality`)
        if (!conn.dracin) conn.dracin = {}
        let result
        if (conn.dracin[bookId]) {
          result = conn.dracin[bookId]
        } else {
          const req = await fetchData(global.API("ryhar", "/api/internet/dramabox/allepisode", { bookId: bookId }, "apikey"))
          result = req.result
          if (!result.length) return m.reply("Tidak dapat menemukan data!, cek kembali book id kamu!")
          conn.dracin[bookId] = result
        }

        if (!result.length) return m.reply("Tidak dapat menemukan data!, cek kembali book id kamu!")

        const episode = result.find((v) => v.chapterId == chapterId)
        if (!episode) return m.reply("Tidak dapat menemukan data!, cek kembali chapter id kamu!")
        if (parseInt(episode.chapterIndex + 1) > 10 && !isPrems) return global.dfail("premium", m, conn)

        for (let i = 0; i < episode.cdnList.length; i++) {
          if (episode.cdnList[i].videoPathList.find((v) => v.quality == quality)) {
            try {
              const video = episode.cdnList[i].videoPathList.find((v) => v.quality == quality)
              const caption = `${episode.chapterName} - ${episode.senseRightsLoadInfo.desc}`.trim()

              const videoBuffer = await conn.getFile(video.videoPath)
              const fileSize = videoBuffer.data.length
              if (fileSize / 1024 / 1024 > 50) {
                const ephemeral = conn.chats[m.chat]?.metadata?.ephemeralDuration || conn.chats[m.chat]?.ephemeralDuration || false
                await conn.sendMessage(m.chat, { document: videoBuffer.data, fileName: caption + "." + videoBuffer.ext, mimetype: videoBuffer.mime }, { quoted: m, ephemeralExpiration: ephemeral })
              } else {
                await conn.sendFile(m.chat, videoBuffer.data, caption + "." + videoBuffer.ext, "", m)
              }
              break
            } catch (e) {}
          }
        }
      } finally {
        await conn.loading(m, conn, true)
      }
      break
    }
  }
}
handler.help = ["dracin"]
handler.tags = ["film"]
handler.command = /^(dracin(-detail|-episode|-download)?)$/i
handler.limit = true
export default handler
