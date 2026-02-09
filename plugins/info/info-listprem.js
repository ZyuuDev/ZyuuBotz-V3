import { msToDuration } from "../../lib/func.js"

let handler = async (m, { senderKey, conn, args }) => {
  let user = Object.entries(global.db.data.users)
    .filter((user) => new Date() - user[1].premiumTime < 0)
    .map(([key, value]) => {
      return { ...value, jid: key }
    })
  let users = global.db.data.users[senderKey]
  let name = "🌟 Premium"
  let premTime = global.db.data.users[senderKey].premiumTime
  let prem = global.db.data.users[senderKey].premium
  let waktu = msToDuration(`${premTime - new Date() * 1} `)
  let sortedP = user.map(toNumber("premiumTime")).sort(sort("premiumTime"))
  let len = args[0] && args[0].length > 0 ? Math.min(100, Math.max(parseInt(args[0]), 10)) : Math.min(10, sortedP.length)
  let fkon = { key: { fromMe: false, participant: `${senderKey.split`@`[0]}@s.whatsapp.net`, ...(m.chat ? { remoteJid: "16504228206@s.whatsapp.net" } : {}) }, message: { contactMessage: { displayName: `${name}`, vcard: `BEGIN:VCARD\nVERSION:3.0\nN:;a,;;;\nFN:${name}\nitem1.TEL;waid=${senderKey.split("@")[0]}:${senderKey.split("@")[0]}\nitem1.X-ABLabel:Ponsel\nEND:VCARD` } } }
  conn.reply(
    m.chat,
    `––––––『 *PREMIUM* 』––––––

┌✦ *My Premium Time:*
┊• *Name:* ${users.registered ? users.name : conn.getName(senderKey)}
${new Date() - users.premiumTime < 0 ? `${msToDuration(users.premiumTime - new Date() * 1)}` : "┊• *PremiumTime:* Expired 🚫"}
┗━═┅═━––––––๑

•·–––––––––––––––––––––·•
${sortedP.slice(0, len).map(
  ({ jid, name, premiumTime, registered }, i) => `

┌✦ ${registered ? name : conn.getName(jid)}
┊• wa.me/${jid.split`@`[0]}
${premiumTime > 0 ? `${msToDuration(premiumTime - new Date() * 1)}` : "┊ *EXPIRED 🚫*"}`,
).join`\n┗━═┅═━––––––๑`}
┗━═┅═━––––––๑
`.trim(),
    fkon,
  )
}
handler.help = ["premlist"]
handler.tags = ["info"]
handler.command = /^(list(prem|premium)|(prem|premium)list)$/i
export default handler

function sort(property, ascending = true) {
  if (property) return (...args) => args[ascending & 1][property] - args[!ascending & 1][property]
  else return (...args) => args[ascending & 1] - args[!ascending & 1]
}

function toNumber(property, _default = 0) {
  if (property)
    return (a, i, b) => {
      return { ...b[i], [property]: a[property] === undefined ? _default : a[property] }
    }
  else return (a) => (a === undefined ? _default : a)
}
