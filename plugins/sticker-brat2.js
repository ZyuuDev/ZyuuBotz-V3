import axios from "axios"
import { execSync } from "child_process"
import fs from "fs"
import path from "path"
import { fileURLToPath } from "url"
import { sticker } from '../lib/sticker.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const handler = async (m, { conn, text, usedPrefix, command }) => {
    try {
        if (!text) return m.reply(`Masukan text! \n\nContoh : \n${usedPrefix + command} Aku sayank hu tao bjir`)
        await global.loading(m, conn)
        const words = text.split(" ")
        const tempDir = path.join(process.cwd(), "tmp")
        if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir)
        const framePaths = []

        for (let i = 0; i < words.length; i++) {
            const currentText = words.slice(0, i + 1).join(" ")

            const res = await axios.get(global.API('https://brat.caliphdev.com', '/api/brat', { text: currentText }, null), { responseType: "arraybuffer" }).catch((e) => e.response)

            const framePath = path.join(tempDir, `frame${i}.mp4`)
            fs.writeFileSync(framePath, res.data)
            framePaths.push(framePath)
        }

        const fileListPath = path.join(tempDir, "filelist.txt")
        let fileListContent = ""

        for (let i = 0; i < framePaths.length; i++) {
            fileListContent += `file '${framePaths[i]}'\n`
            fileListContent += `duration 0.5\n` // Durasi setiap frame 500 milidetik
        }

        fileListContent += `file '${framePaths[framePaths.length - 1]}'\n`
        fileListContent += `duration 3\n` // Frame terakhir memiliki durasi 3 detik

        fs.writeFileSync(fileListPath, fileListContent)

        const outputVideoPath = path.join(tempDir, "output.mp4")
        execSync(`ffmpeg -y -f concat -safe 0 -i ${fileListPath} -vf "fps=30" -c:v libx264 -preset veryfast -pix_fmt yuv420p -t 00:00:10 ${outputVideoPath}`,)

        let stiker = await sticker(outputVideoPath, false, global.config.stickpack, global.config.stickauth)
        await conn.sendFile(m.chat, stiker, '', '', m)

        framePaths.forEach((filePath) => fs.unlinkSync(filePath))
        fs.unlinkSync(fileListPath)
        fs.unlinkSync(outputVideoPath)
    } finally {
        await global.loading(m, conn, true)
    }
}

handler.help = ["brat2"]
handler.tags = ["sticker"]
handler.command = /^(brat2)$/i
export default handler