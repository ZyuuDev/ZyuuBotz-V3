import axios from 'axios';
import { fileTypeFromBuffer } from 'file-type';
import FormData from 'form-data';
import fetch from 'node-fetch';

/**
 * Upload image to telegra.ph / imgbb / neko.pe
 * Supported all mimetype
 * @param {Buffer} buffer Media Buffer
 * @param {boolean} json Return the response as a JSON object if true
 * @return {Promise<string|object>}
 */
export default async (buffer, json = false) => {
	const { ext, mime } = await fileTypeFromBuffer(buffer);
	const r = (Math.random() + 1).toString(36).substring(2);
	const filename = r + '.' + ext;
	const blob = buffer; // Using Buffer directly, no need for Blob in Node.js
	let form = new FormData();
	let host, link, filesize, status = true;

	form.append('file', blob, filename);

	const headers = {
		'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
		'Cookie': 'PHPSESSID=ugpgvu6fgc4592jh7ht9d18v49; _ga=GA1.2.1126798330.1625045680; _gid=GA1.2.1475525047.1625045680; __gads=ID=92b58ed9ed58d147-221917af11ca0021:T=1625045679:RT=1625045679:S=ALNI_MYnQToDW3kOUClBGEzULNjeyAqOtg'
	};

	try {
		// Try uploading to catbox.moe
		const formData = new FormData();
		formData.append('reqtype', 'fileupload');
		formData.append('fileToUpload', blob, 'file.' + ext);
		const response = await fetch('https://catbox.moe/user/api.php', {
		method: 'POST',
		body: formData,
		headers
		});
		host = 'https://catbox.moe';
		link = await response.text();
		if (!/http/.test(link)) throw new Error('Invalid URL from catbox.moe');
		filesize = niceBytes(Buffer.byteLength(buffer));
	} catch {
		try {
		// Try uploading to imgbb
		const response = await axios.post('https://api.imgbb.com/1/upload', form, {
			params: {
			'expiration': '172800',
			'key': 'b5489c347edab5730ba906b8da730369'
			},
			headers
		});
		host = 'https://imgbb.com';
		link = response.data.data.url;
		filesize = response.data.data.size;
		} catch {
		try {
			// Try uploading to neko.pe
			const response = await fetch('https://storage.neko.pe/api/upload.php', {
			method: 'POST',
			body: form,
			});
			const data = await response.json();
			host = 'https://neko.pe';
			link = data.result.url_file;
			filesize = data.result.filesize;
		} catch {
			try {
			// Try uploading to file.btch.bz
			const response = await fetch('https://file.btch.rf.gd/api/upload.php', {
				method: 'POST',
				body: form,
			});
			const data = await response.json();
			host = 'https://file.btch.bz';
			link = data.result.url;
			filesize = niceBytes(Buffer.byteLength(buffer));
			} catch {
			try {
				// Try uploading to cdn.meitang.xyz
				const response = await fetch('https://cdn.meitang.xyz/api/upload.php', {
				method: 'POST',
				body: form,
				});
				const data = await response.json();
				host = 'https://cdn.meitang.xyz';
				link = data.result.url;
				filesize = niceBytes(Buffer.byteLength(buffer));
			} catch (e) {
				console.error('All upload attempts failed:', e);
				status = false;
			}
			}
		}
		}
	}

	if (!status) return false;

	if (json) {
		return {
		status: true,
		result: {
			host: host,
			filename: filename,
			mimetype: mime,
			filesize: filesize,
			url: link
		}
		};
	} else {
		return link;
	}
	};

	/**
	 * Converts byte size to a human-readable format
	 * @param {number} x Byte size
	 * @return {string} Human-readable byte size
	 */
	function niceBytes(x) {
	const units = ['bytes', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB'];
	let l = 0, n = parseInt(x, 10) || 0;
	while (n >= 1024 && ++l) {
		n = n / 1024;
	}
	return (n.toFixed(n < 10 && l > 0 ? 1 : 0) + ' ' + units[l]);
}
