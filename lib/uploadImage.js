import axios from 'axios'
import FormData from 'form-data'
import { fileTypeFromBuffer } from 'file-type'

export default async (buffer) => {
	let { data } = await conn.getFile(buffer, true)
	let form = new FormData()
	let { ext } = await fileTypeFromBuffer(data)
	form.append("fileToUpload", data, Date.now() + ext)
  	form.append("reqtype", "fileupload")
	let result = await req('https://catbox.moe/user/api.php', form, { headers: form.getHeaders() })
	return result
}

async function req(url, body, opt = {}) {
	let { data } = await axios(url, {
		method: 'post',
		data: body,
		headers: opt.headers,
		maxContentLength: Infinity,
		maxBodyLength: Infinity
	})
	return data
}