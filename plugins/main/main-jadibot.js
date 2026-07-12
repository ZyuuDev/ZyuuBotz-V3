let handler = async (m) => {
  m.reply("Ingin jadi bot wa? segera daftarkan nomor kamu di website jadibotwa.xyz")
}

handler.help = ["jadibot"]
handler.tags = ["main"]
handler.command = /^(jadibot)$/i

export default handler
