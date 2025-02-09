import cp, { exec as _exec } from 'child_process'
import { promisify } from 'util'
import fs from 'fs'
let exec = promisify(_exec).bind(cp)
let handler = async (m, { conn, isOwner, command, text }) => {
    await m.reply("Loading...")
    let d = new Date
    let date = d.toLocaleDateString('id', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
    })
    let filename = `backup_${date.replace(/ /gi, "-")}.zip`
    await exec(`zip ${filename} * json/* lib/* media/* plugins/* src/* src/Aesthetic/* src/font/* src/kertas/* views/* views/img/*`)
    await delay(10000)
    await conn.sendMessage(m.sender, { document: fs.readFileSync(`./${filename}`), mimetype: 'application/zip', fileName: filename }, { quoted: m })
    await delay(5000)
    fs.promises.unlink(`./${filename}`)
}
handler.help = ['backupsc']
handler.tags = ['owner']
handler.command = /^(backup(script|sc))$/i
handler.mods = true
export default handler

const isNumber = x => typeof x === 'number' && !isNaN(x)
const delay = ms => isNumber(ms) && new Promise(resolve => setTimeout(function () {
    clearTimeout(this)
    resolve()
}, ms))
