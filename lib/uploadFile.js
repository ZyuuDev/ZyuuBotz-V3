import fetch from "node-fetch"
import { FormData, Blob } from "node-fetch"

export default async function uploadFile(buffer) {
  const form = new FormData()
  form.append("image", new Blob([buffer], { type: "image/jpeg" }), "image.jpg")

  const res = await fetch(global.config.APIs["ryhar"] + "/api/image/upload", {
    method: "POST",
    body: form,
  })

  const { data } = await res.json()

  return data.url
}
