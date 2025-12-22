import PDFDocument from "pdfkit"
import axios from "axios"
import BodyForm from "form-data"
import fs from "fs"
import * as cheerio from "cheerio"
import Helper from "./helper.js"
import path from "path"
import ffmpeg from "fluent-ffmpeg"
import { jsPDF } from "jspdf"
const conn = global.conn

export { ffmpeg }

export function toPtt(audioBuffer) {
  return new Promise((resolve, reject) => {
    const tmpDir = path.join(Helper.__dirname(import.meta.url), "../tmp")
    if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir)

    const inputPath = path.join(tmpDir, `${Date.now()}-input.mp3`)
    const outputPath = path.join(tmpDir, `${Date.now()}-ptt.ogg`)

    fs.writeFile(inputPath, audioBuffer, (err) => {
      if (err) return reject(err)

      const command = ffmpeg(inputPath).audioCodec("libopus").audioChannels(1).audioFrequency(48000).format("ogg").outputOptions(["-compression_level 10", "-application voip"])

      command
        .on("error", (err) => reject(err))
        .on("end", () => {
          const resultBuffer = fs.readFileSync(outputPath)
          resolve({
            data: resultBuffer,
            filename: path.basename(outputPath),
            delete: () => {
              fs.unlinkSync(inputPath)
              fs.unlinkSync(outputPath)
            },
          })
        })
        .save(outputPath)
    })
  })
}

export function toAudio(videoBuffer, format = "mp3") {
  return new Promise((resolve, reject) => {
    const tmpDir = path.join(Helper.__dirname(import.meta.url), "../tmp")
    if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir)

    const tempVideoPath = path.join(tmpDir, `${Date.now()}-input.mp4`)
    const tempAudioPath = path.join(tmpDir, `${Date.now()}.${format}`)

    fs.writeFile(tempVideoPath, videoBuffer, (err) => {
      if (err) return reject(err)

      const command = ffmpeg(tempVideoPath).outputOptions("-vn").format(format)

      switch (format) {
        case "mp3":
          command.audioCodec("libmp3lame")
          break
        case "ogg":
          command.audioCodec("libvorbis")
          break
        case "aac":
          command.audioCodec("aac")
          command.format("adts")
          break
        case "flac":
          command.audioCodec("flac")
          break
        case "wav":
          break
        default:
          return reject(new Error("Format audio tidak didukung."))
      }

      command
        .on("end", () => {
          fs.readFile(tempAudioPath, (err, audioBuffer) => {
            if (err) return reject(err)
            resolve({
              data: audioBuffer,
              filename: tempAudioPath,
            })
          })
        })
        .on("error", (err) => {
          reject(err)
        })
        .save(tempAudioPath)
    })
  })
}

export function toVideo(audioBuffer, audioFormat = "mp3") {
  return new Promise((resolve, reject) => {
    const tmpDir = path.join(Helper.__dirname(import.meta.url), "../tmp")
    if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir)

    const timestamp = Date.now()
    const audioPath = path.join(tmpDir, `${timestamp}.${audioFormat}`)
    const outputVideoPath = path.join(tmpDir, `${timestamp}.mp4`)

    fs.writeFile(audioPath, audioBuffer, (err) => {
      if (err) return reject(err)

      ffmpeg()
        .input("color=black:s=1280x720:d=9999")
        .inputFormat("lavfi")
        .input(audioPath)
        .outputOptions(["-c:v libx264", "-tune stillimage", "-c:a aac", "-b:a 192k", "-shortest"])
        .output(outputVideoPath)
        .on("end", () => {
          fs.readFile(outputVideoPath, (err, videoBuffer) => {
            fs.unlink(audioPath, () => {})
            if (err) return reject(err)
            resolve({
              data: videoBuffer,
              filename: outputVideoPath,
            })
          })
        })
        .on("error", (err) => {
          fs.unlink(audioPath, () => {})
          reject(err)
        })
        .run()
    })
  })
}

export function toPDF(images, opt = {}) {
  return new Promise(async (resolve, reject) => {
    if (!Array.isArray(images)) images = [images]
    let buffs = [],
      doc = new PDFDocument({
        margin: 0,
        size: "A4",
      })
    for (let x = 0; x < images.length; x++) {
      if (/.webp|.gif/.test(images[x])) continue
      let data = (
        await axios.get(images[x], {
          responseType: "arraybuffer",
          ...opt,
        })
      ).data
      doc.image(data, 0, 0, {
        fit: [595.28, 841.89],
        align: "center",
        valign: "center",
      })
      if (images.length != x + 1) doc.addPage()
    }
    doc.on("data", (chunk) => buffs.push(chunk))
    doc.on("end", () => resolve(Buffer.concat(buffs)))
    doc.on("error", (err) => reject(err))
    doc.end()
  })
}

export async function toPDFv2(imageUrls, options = {}) {
  const { margin = 10, orientation = "portrait", format = "a4" } = options

  try {
    const pdf = new jsPDF(orientation, "mm", format)

    const pageWidth = pdf.internal.pageSize.getWidth()
    const pageHeight = pdf.internal.pageSize.getHeight()
    const maxWidth = pageWidth - margin * 2
    const maxHeight = pageHeight - margin * 2

    for (let i = 0; i < imageUrls.length; i++) {
      try {
        const response = await conn.getFile(imageUrls[i])

        const base64 = Buffer.from(response.data, "binary").toString("base64")
        const mimeType = response.mime || "image/jpeg"
        const imageData = `data:${mimeType};base64,${base64}`

        const dimensions = await getImageDimensions(imageData)

        const ratio = Math.min(maxWidth / dimensions.width, maxHeight / dimensions.height)
        const width = dimensions.width * ratio
        const height = dimensions.height * ratio

        const x = (pageWidth - width) / 2
        const y = (pageHeight - height) / 2

        if (i > 0) {
          pdf.addPage()
        }

        pdf.addImage(imageData, "JPEG", x, y, width, height)
      } catch (error) {
        console.error(`Error processing image ${i + 1}:`, error.message)

        continue
      }
    }

    const pdfBuffer = Buffer.from(pdf.output("arraybuffer"))
    return pdfBuffer
  } catch (error) {
    console.error("Error creating PDF:", error)
    throw new Error("Gagal membuat PDF: " + error.message)
  }
}

function getImageDimensions(base64Data) {
  return new Promise((resolve, reject) => {
    const buffer = Buffer.from(base64Data.split(",")[1], "base64")

    if (buffer[0] === 0xff && buffer[1] === 0xd8) {
      const dimensions = getJPEGDimensions(buffer)
      if (dimensions) return resolve(dimensions)
    }

    if (buffer[0] === 0x89 && buffer[1] === 0x50) {
      const dimensions = getPNGDimensions(buffer)
      if (dimensions) return resolve(dimensions)
    }

    resolve({ width: 800, height: 600 })
  })
}

function getJPEGDimensions(buffer) {
  try {
    let offset = 2
    while (offset < buffer.length) {
      if (buffer[offset] !== 0xff) break

      const marker = buffer[offset + 1]

      if (marker === 0xc0 || marker === 0xc2) {
        const height = buffer.readUInt16BE(offset + 5)
        const width = buffer.readUInt16BE(offset + 7)
        return { width, height }
      }

      offset += 2 + buffer.readUInt16BE(offset + 2)
    }
  } catch (e) {
    return null
  }
  return null
}

function getPNGDimensions(buffer) {
  try {
    const width = buffer.readUInt32BE(16)
    const height = buffer.readUInt32BE(20)
    return { width, height }
  } catch (e) {
    return null
  }
}

export async function toPDFSimple(imageUrls) {
  const pdf = new jsPDF("portrait", "mm", "a4")
  const pageWidth = pdf.internal.pageSize.getWidth()
  const pageHeight = pdf.internal.pageSize.getHeight()

  for (let i = 0; i < imageUrls.length; i++) {
    try {
      const { data } = await axios.get(imageUrls[i], {
        responseType: "arraybuffer",
        timeout: 30000,
      })

      const base64 = Buffer.from(data, "binary").toString("base64")
      const imageData = `data:image/jpeg;base64,${base64}`

      if (i > 0) pdf.addPage()

      pdf.addImage(imageData, "JPEG", 10, 10, pageWidth - 20, pageHeight - 20)
    } catch (error) {
      console.error(`Error on image ${i + 1}:`, error.message)
      continue
    }
  }

  return Buffer.from(pdf.output("arraybuffer"))
}

export function webp2mp4File(path) {
  return new Promise((resolve, reject) => {
    const form = new BodyForm()
    form.append("new-image-url", "")
    form.append("new-image", fs.createReadStream(path))
    axios({
      method: "post",
      url: "https://ezgif.com/webp-to-mp4",
      data: form,
      headers: {
        "Content-Type": `multipart/form-data; boundary=${form._boundary}`,
      },
    })
      .then(({ data }) => {
        const bodyFormThen = new BodyForm()
        const $ = cheerio.load(data)
        const file = $('input[name="file"]').attr("value")
        bodyFormThen.append("file", file)
        bodyFormThen.append("convert", "Convert WebP to MP4!")
        axios({
          method: "post",
          url: "https://ezgif.com/webp-to-mp4/" + file,
          data: bodyFormThen,
          headers: {
            "Content-Type": `multipart/form-data; boundary=${bodyFormThen._boundary}`,
          },
        })
          .then(({ data }) => {
            const $ = cheerio.load(data)
            const result = "https:" + $("div#output > p.outfile > video > source").attr("src")
            resolve({
              status: true,
              message: "Created By Satzz",
              result: result,
            })
          })
          .catch(reject)
      })
      .catch(reject)
  })
}
