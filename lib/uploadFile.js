import fetch from "node-fetch"
import { FormData, Blob } from "node-fetch"
import { fileTypeFromBuffer } from "file-type"

export default async function uploadFile(buffer) {
  const type = await fileTypeFromBuffer(buffer)

  const mime = type?.mime || "application/octet-stream"
  const ext = type?.ext || "bin"
  const isImage = mime.startsWith("image/")

  const form = new FormData()
  const fieldName = isImage ? "image" : "file"
  const fileName = `upload.${ext}`
  form.append(fieldName, new Blob([buffer], { type: mime }), fileName)

  const endpoint = isImage ? "/image/upload" : "/file/upload"
  const res = await fetch(global.config.APIs["ryhar"] + endpoint, {
    method: "POST",
    body: form,
  })

  const { data } = await res.json()

  return data.url
}
