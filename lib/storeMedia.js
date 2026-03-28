import fs from "fs"
import path from "path"
import crypto from "crypto"
import { fileURLToPath } from "url"
import { fileTypeFromBuffer } from "file-type"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const BASE_DIR = path.join(__dirname, "..")
const IMAGE_DIR = path.join(BASE_DIR, "store", "image")
const VIDEO_DIR = path.join(BASE_DIR, "store", "video")

function ensureDirectories() {
  for (const dir of [IMAGE_DIR, VIDEO_DIR]) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true })
    }
  }
}

function generateFileName(ext) {
  const id = crypto.randomBytes(8).toString("hex")
  return `${Date.now()}_${id}.${ext}`
}

/**
 * Save media buffer to local store folder
 * @param {Buffer} buffer - media buffer
 * @returns {Promise<{filePath: string, mediaType: string}>}
 */
export async function saveStoreMedia(buffer) {
  ensureDirectories()

  const type = await fileTypeFromBuffer(buffer)
  if (!type) throw new Error("Tidak dapat mendeteksi tipe file")

  const { mime, ext } = type
  const isImage = /^image\/(jpe?g|png)$/.test(mime)
  const isVideo = /^video\/mp4$/.test(mime)

  if (!isImage && !isVideo) {
    throw new Error("Hanya support image (jpg/png) atau video (mp4)")
  }

  const targetDir = isImage ? IMAGE_DIR : VIDEO_DIR
  const fileName = generateFileName(ext)
  const filePath = path.join(targetDir, fileName)

  await fs.promises.writeFile(filePath, buffer)

  return { filePath, mediaType: isImage ? "image" : "video" }
}

/**
 * Delete a previously saved store media file
 * @param {string} filePath - absolute path to the file
 */
export async function deleteStoreMedia(filePath) {
  if (!filePath || typeof filePath !== "string") return

  const normalizedPath = path.resolve(filePath)
  const isInsideStore = normalizedPath.startsWith(path.resolve(IMAGE_DIR)) || normalizedPath.startsWith(path.resolve(VIDEO_DIR))

  if (!isInsideStore) return

  try {
    await fs.promises.unlink(normalizedPath)
  } catch (err) {
    if (err.code !== "ENOENT") {
      console.error(`Failed to delete store media: ${normalizedPath}`, err)
    }
  }
}
