import cp from 'child_process'
import { promisify } from 'util'
import { isHostExecEnabled } from '../../lib/security.js'

let exec = promisify(cp.exec).bind(cp)
let handler = async (m) => {
    if (!isHostExecEnabled()) {
        return m.reply("Security Alert: Diagnostic execution is disabled on this host.")
    }
    let o
    try {
        o = await exec('python3 speed.py')
    } catch (e) {
        o = e
    } finally {
        let { stdout, stderr } = o
        if (stdout && stdout.trim()) m.reply(stdout)
        if (stderr && stderr.trim()) m.reply(stderr)
    }
}
handler.help = ['testspeed']
handler.tags = ['info']
handler.command = /^(testspeed|speedtest)$/i
handler.mods = true
handler.platformOnly = true

export default handler