import cp from 'child_process'
import { promisify } from 'util'
import { isHostExecEnabled } from '../../lib/security.js'

let exec = promisify(cp.exec).bind(cp)
let handler = async (m) => {
    if (!isHostExecEnabled()) {
        return m.reply("Security Alert: Host inspection commands are disabled on this platform.")
    }
    let o
    try {
        o = await exec('df -h')
    } catch (e) {
        o = e
    } finally {
        let { stdout, stderr } = o
        if (stdout && stdout.trim()) m.reply(stdout)
        if (stderr && stderr.trim()) m.reply(stderr)
    }
}
handler.help = ['statserver']
handler.tags = ['info']
handler.command = /^(statserver)$/i
handler.mods = true
handler.platformOnly = true

export default handler
