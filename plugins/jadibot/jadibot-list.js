import { msToTime, msToDuration, msToDurationv2 } from "../../lib/func.js"

let handler = async (m, { conn, isMods, senderKey }) => {
  const bot = global.db.data.bots
  const store = bot.jadibot || {}

  const rows = (
    await Promise.all(
      Object.keys(store).map(async (num) => {
        const data = store[num]
        if (!data) return null

        if (!isMods && data.owner !== senderKey) return null

        const name = await conn.getName(num + "@s.whatsapp.net")
        const owner = await conn.getName(data.owner)
        const aktif = data.aktif ?? false

        const expMs = Number(data.expiredAt || 0)
        const left = expMs ? msToDuration(Date.now() - expMs) : "∞"
        const until = expMs ? msToTime(expMs) : "∞"

        const up = data.since ? msToDurationv2(Date.now() - data.since) : "-"

        return {
          name,
          num: "wa.me/" + num,
          aktif,
          left,
          until,
          up,
          owner,
        }
      }),
    )
  ).filter(Boolean)

  if (!rows.length) return m.reply("Tidak ada bot tercatat di database.")

  let txt = `*DAFTAR JADIBOT*

*Total Bot :* ${rows.length}\n\n`

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i]
    txt += `*Bot ${i + 1}*
*Nama :* ${r.name}
*Nomor :* ${r.num}
*Status :* ${r.aktif ? "Aktif" : "Nonaktif"}
*Owner :* ${r.owner}
*Uptime :* ${r.up}
*Sisa Waktu :* ${r.left}
*Expired :* ${r.until}
\n`
  }

  txt += `_Total : ${rows.length} bot terdaftar_`

  m.reply(txt)
}
handler.help = ["listjadibot"]
handler.tags = ["jadibot"]
handler.command = /^(listjadibot|listbot|listjadibotaktif|listbotaktif|jadibotlist)$/i

export default handler
