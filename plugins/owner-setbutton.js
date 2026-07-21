let handler = async (m, { conn, args, usedPrefix, command }) => {
  if (!args[0]) return m.reply(`*Format salah!*\n\nContoh:\n${usedPrefix + command} 1 (Untuk button biasa)\n${usedPrefix + command} 2 (Untuk buttonv2)\n${usedPrefix + command} 0 (Untuk mematikan button)`)
  
  let num = parseInt(args[0])
  if (![0, 1, 2].includes(num)) return m.reply(`*Input salah!*\nPilih 1 untuk button biasa, 2 untuk buttonv2, atau 0 untuk mematikan button.`)
  
  let settings = global.db.data.settings[conn.user.jid]
  if (num === 0) {
    settings.button = false
    m.reply('*Button berhasil dimatikan*')
  } else if (num === 1) {
    settings.button = 1
    m.reply('*Button biasa berhasil diaktifkan*')
  } else if (num === 2) {
    settings.button = 2
    m.reply('*Button V2 berhasil diaktifkan*')
  }
}

handler.help = ['setbutton']
handler.tags = ['owner']
handler.command = /^(setbutton)$/i
handler.owner = true

export default handler
