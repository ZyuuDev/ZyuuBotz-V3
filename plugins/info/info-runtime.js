import { msToDuration } from "../../lib/func.js"

let handler = async (m, { conn }) => {
  let _muptime
  if (process.send) {
    process.send("uptime")
    _muptime =
      (await new Promise((resolve) => {
        process.once("message", resolve)
        setTimeout(resolve, 1000)
      })) * 1000
  }
  let muptime = msToDuration(_muptime)
  m.reply(muptime)
}
handler.help = ["runtime"]
handler.tags = ["info"]
handler.command = ["runtime", "rt"]
export default handler
