import { stopChild, canon, getChildByNumber } from "../../lib/jadibot.js"
import { msToTime } from "../../lib/func.js"

let handler = async (m, { conn, text, usedPrefix, command, senderKey, isMods }) => {
  let num = canon(text || "")

  const bot = global.db.data.bots
  if (!bot.jadibot) bot.jadibot = {}

  const jadibot = bot.jadibot

  if (!num) {
    const keys = Object.keys(jadibot).filter((v) => {
      return isMods || jadibot[v].owner === senderKey
    })

    if (keys.length === 0) {
      return conn.reply(m.chat, `Tidak ada sesi jadibot yang ${isMods ? "terdaftar" : "kamu miliki"}.\n\n_Tidak ada yang bisa dihapus_`, m)
    }

    if (keys.length > 1) {
      const list = await Promise.all(
        keys.map(async (v, i) => {
          const name = await conn.getName(v + "@s.whatsapp.net")
          const status = jadibot[v].aktif ? "Aktif" : "Tidak Aktif"
          const expired = jadibot[v].expiredAt ? msToTime(jadibot[v].expiredAt) : "∞"

          const child = getChildByNumber(v)
          const connStatus = child?.user?.id ? " (Connected)" : ""

          return [`${usedPrefix}${command} ${v}`, (i + 1).toString(), `*Nama :* ${name}\n*Nomor :* ${v}\n*Status :* ${status}${connStatus}\n*Expired :* ${expired}`]
        }),
      )
      return await conn.textList(m.chat, `*Pilih jadibot yang ingin DIHAPUS PERMANEN :*\n\n_Session dan semua data akan dihapus!_`, false, list, m)
    } else if (keys.length === 1) {
      num = keys[0]
    }
  }

  if (!num) {
    return conn.reply(m.chat, `Nomor tidak valid.\n\nContoh :\n*${usedPrefix}${command} 62xxxxxxxxxx*`, m)
  }

  if (!jadibot[num]) {
    return conn.reply(m.chat, `Sesi ${num} tidak ditemukan di database.\n\n_Tidak ada yang perlu dihapus_`, m)
  }

  if (!isMods && jadibot[num].owner !== senderKey) {
    return conn.reply(m.chat, `Kamu bukan owner dari jadibot ${num}`, m)
  }

  await conn.reply(m.chat, `Menghapus sessions jadibot ${num}...\n\n_Mohon tunggu, proses ini akan :_\n- Memutus koneksi bot\n- Menghapus file session\n- Menghapus data dari database`, m)

  try {
    const isModAction = isMods && jadibot[num]?.owner !== senderKey
    await stopChild(num, "deleted")

    if (isModAction) {
      await conn.reply(m.chat, `Sesi jadibot ${num} berhasil dihapus oleh moderator!`, m)
    } else {
      await conn.reply(m.chat, `Sesi jadibot ${num} berhasil dihapus!`, m)
    }
  } catch (e) {
    console.error("Error deleting bot:", e)
    await conn.reply(m.chat, `Terjadi error saat menghapus jadibot ${num} :\n\n${e?.message || e}\n\n_Silakan coba lagi atau hubungi admin._`, m)
  }
}

handler.help = ["deletebot"]
handler.tags = ["jadibot"]
handler.command = /^((del|delete|hapus)(bot|jadibot|session))$/i
handler.botUtama = true

export default handler
