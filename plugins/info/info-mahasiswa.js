import { fetchData } from "../../lib/func.js"

let handler = async (m, { conn, usedPrefix, command, text }) => {
    if (!text) return m.reply(`Format pencarian tidak valid.\n\nKetik: ${usedPrefix + command} <nama mahasiswa>\nContoh: ${usedPrefix + command} Bayu Pratama`)
    
    try {
        let json = await fetchData(global.API("ryhar", "/internet/pddikti", { query: text, type: "mahasiswa" }, "apikey"))
        
        if (!json.success) return m.reply(json.message || "Gagal menghubungi server API.")
        if (!json.data || !json.data.mahasiswa || json.data.mahasiswa.length === 0) return m.reply("Data mahasiswa tidak ditemukan.")
        
        let teks = json.data.mahasiswa.map((v, i) => 
            `*${i + 1}. ${v.nama}*\n` +
            `NIM: ${v.nim}\n` +
            `Universitas: ${v.nama_pt} ${v.sinkatan_pt ? `(${v.sinkatan_pt})` : ""}\n` +
            `Program Studi: ${v.nama_prodi}`
        ).join("\n\n")
        
        m.reply(`*HASIL PENCARIAN MAHASISWA*\n\n${teks}`)
    } catch (e) {
        m.reply("Terjadi kesalahan sistem saat memproses permintaan.")
    }
}
handler.help = ["mahasiswa"]
handler.tags = ["info"]
handler.command = /^(mahasiswa)$/i
export default handler 