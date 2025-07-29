import cp, { exec as _exec } from 'child_process'
import { promisify } from 'util'
import fs from 'fs'

let exec = promisify(_exec).bind(cp)

let handler = async (m, { senderKey, conn, isOwner, command, text }) => {
    await m.reply("Loading...")
    
    let d = new Date
    let date = d.toLocaleDateString('id', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
    })

    let filename = `backup_${date.replace(/ /gi, "-")}.zip`

    const { stdout } = await exec(`
        find . -maxdepth 1 \\( -type f -o -type d \\) \
        -not -name '.' \
        -not -name 'node_modules' \
        -not -name '.git' \
        -not -name 'sessions' \
        -not -name 'tmp'
    `)
    let list = stdout
        .split('\n')
        .map(v => v.trim())
        .filter(v => v && v !== '.')
        .map(v => `"${v}"`)
        .join(' ')

    await exec(`zip -r "${filename}" ${list}`)

    await delay(10000)

    await conn.sendMessage(senderKey, {
        document: fs.readFileSync(`./${filename}`),
        mimetype: 'application/zip',
        fileName: filename
    }, { quoted: m })

    await delay(5000)
    await fs.promises.unlink(`./${filename}`)
}

handler.help = ['backupsc']
handler.tags = ['owner']
handler.command = /^(backup(script|sc))$/i
handler.mods = true
export default handler

const isNumber = x => typeof x === 'number' && !isNaN(x)
const delay = ms => isNumber(ms) && new Promise(resolve => setTimeout(resolve, ms))