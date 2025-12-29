import { fetchData, getAdReply } from "../../lib/func.js"
import { concatenateVideoBuffers } from "../../lib/converter.js"
import path from "path"
import fs from "fs"

const videosPerPart = 20

const handler = async (m, { conn, usedPrefix, command, text, isPrems }) => {
  switch (command) {
    case "dracin": {
      try {
        await conn.loading(m, conn)
        if (!text) return m.reply(`Masukan nama film yang kamu cari! \n\nContoh: \n${usedPrefix + command} nenek kramat`)
        const { result } = await fetchData(global.API("ryhar", "/api/internet/dramabox/search", { q: text }, "apikey"))
        if (!result.length) return m.reply("Tidak ada hasil!")
        const list = result.map((v, i) => {
          return [`${usedPrefix}dracin-detail ${v.bookId}`, (i + 1).toString(), `*${v.bookName.trim()}* \n*Protagonist :* ${v.protagonist}\n*Tag Name :* ${v.tagNames.join(", ")}\n*Introduction :* _${v.introduction}_`]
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

        const totalEpisodes = result.length
        const totalParts = Math.ceil(totalEpisodes / videosPerPart)

        const list = []

        for (let part = 1; part <= totalParts; part++) {
          const startIndex = (part - 1) * videosPerPart
          const endIndex = Math.min(startIndex + videosPerPart, totalEpisodes)
          const episodeCount = endIndex - startIndex

          const firstEpisode = result[startIndex]
          const lastEpisode = result[endIndex - 1]

          list.push([`${usedPrefix}dracin-episode ${text}|${part}`, part.toString(), `Part ${part} (${episodeCount} episode)\n` + `Berisi ${firstEpisode.chapterName} - ${lastEpisode.chapterName}`])
        }

        const thumbnail = result[0].chapterImg
        const contextInfo = await getAdReply(conn, result[0].chapterName, result[0].senseRightsLoadInfo.desc, thumbnail, null, null)
        await conn.textList(m.chat, `📊 Total: *${totalEpisodes} episode*\n` + `📦 Dibagi menjadi: *${totalParts} part*\n` + `📹 Setiap part berisi: *${videosPerPart} episode*\n\n` + `Silahkan pilih Part yang kamu inginkan!`, false, list, m, {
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
        const [bookId, partStr] = text.split("|")
        const part = parseInt(partStr)

        if (!bookId || !part) return m.reply(`Masukan Book ID dan Part! \n\nContoh: \n${usedPrefix + command} bookId|1`)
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

        const totalEpisodes = result.length
        const totalParts = Math.ceil(totalEpisodes / videosPerPart)

        if (part > 2 && !isPrems) return global.dfail("premium", m, conn)

        if (part < 1 || part > totalParts) {
          return m.reply(`Part tidak valid! Masukkan nomor antara 1 dan ${totalParts}`)
        }

        if (!result[0]?.cdnList?.[0]?.videoPathList) {
          return m.reply("Tidak dapat menemukan data video!")
        }

        const list = result[0].cdnList[0].videoPathList.map((v, i) => {
          return [`${usedPrefix}dracin-download ${bookId}|${part}|${v.quality}`, (i + 1).toString(), `Quality: ${v.quality}p`]
        })

        const startIndex = (part - 1) * videosPerPart
        const endIndex = Math.min(startIndex + videosPerPart, totalEpisodes)
        const thumbnail = result[startIndex].chapterImg
        const contextInfo = await getAdReply(conn, `Part ${part}: ${result[startIndex].chapterName} - ${result[endIndex - 1].chapterName}`, result[startIndex].senseRightsLoadInfo.desc, thumbnail, null, null)

        await conn.textList(m.chat, `📦 *Part ${part}*\n` + `📊 Berisi: *${endIndex - startIndex} episode*\n` + `📺 Dari: ${result[startIndex].chapterName}\n` + `📺 Sampai: ${result[endIndex - 1].chapterName}\n\n` + `Silahkan pilih kualitas video yang kamu inginkan!`, false, list, m, {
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
        const [bookId, partStr, quality] = text.split("|")
        const part = parseInt(partStr)

        if (!bookId || !part || !quality) {
          return m.reply(`Parameter tidak lengkap! \n\nContoh: \n${usedPrefix + command} bookId|part|quality`)
        }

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

        if (!result.length) return m.reply("Tidak dapat menemukan data!")

        if (part > 2 && !isPrems) return global.dfail("premium", m, conn)

        const totalEpisodes = result.length
        const totalParts = Math.ceil(totalEpisodes / videosPerPart)

        if (part < 1 || part > totalParts) {
          return m.reply(`Part tidak valid! Masukkan nomor antara 1 dan ${totalParts}`)
        }

        const startIndex = (part - 1) * videosPerPart
        const endIndex = Math.min(startIndex + videosPerPart, totalEpisodes)
        const episodeCount = endIndex - startIndex

        const videoBuffers = []
        let successCount = 0
        let failedCount = 0

        await m.reply(`Mulai mengunduh Part ${part} (${episodeCount} episode) dengan kualitas ${quality}p. Mohon tunggu...`)

        for (let i = startIndex; i < endIndex; i++) {
          const episode = result[i]

          const videoPath = episode.cdnList?.[0]?.videoPathList?.find((v) => v.quality == quality)

          if (videoPath) {
            try {
              const currentEpisode = i - startIndex + 1

              const videoBuffer = await conn.getFile(videoPath.videoPath, true)

              videoBuffers.push({
                buffer: videoBuffer.data,
                filename: `${episode.chapterName.trim().replace(/[/\\?%*:|"<>]/g, "-")}.mp4`,
                chapterName: episode.chapterName,
              })

              successCount++
            } catch (error) {
              failedCount++
              console.error(`Error downloading ${episode.chapterName}:`, error.message)
            }
          } else {
            failedCount++
            console.log(`Kualitas ${quality} tidak tersedia untuk ${episode.chapterName}`)
          }
        }

        if (videoBuffers.length === 0) {
          return m.reply(`Tidak ada video yang berhasil diunduh!`)
        }

        const filename = `dracin_${bookId}_part${part}_${quality}p.mp4`
        const outputPath = path.join(process.cwd(), `tmp/${filename}`)

        const tmpDir = path.join(process.cwd(), "tmp")
        if (!fs.existsSync(tmpDir)) {
          fs.mkdirSync(tmpDir, { recursive: true })
        }

        try {
          await concatenateVideoBuffers(
            videoBuffers.map((v) => v.buffer),
            outputPath
          )

          const videoBufferFull = fs.readFileSync(outputPath)

          await conn.sendMessage(
            m.chat,
            {
              document: videoBufferFull,
              fileName: filename,
              mimetype: "video/mp4",
            },
            { quoted: m }
          )

          if (fs.existsSync(outputPath)) {
            fs.unlinkSync(outputPath)
          }
        } catch (error) {
          console.error("Error saat menggabungkan video:", error)
          m.reply("Terjadi kesalahan saat menggabungkan video.")
        }
      } catch (error) {
        console.error("Error in dracin-download:", error)
        m.reply("Terjadi kesalahan saat memproses permintaan Anda.")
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
