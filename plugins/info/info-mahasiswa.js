import { fetchData } from "../../lib/func.js"

let handler = async (m, { conn, usedPrefix, command, text }) => {
    if (!text) return m.reply(`Masukan Nama Mahasiswa! \n\nContoh: \n${usedPrefix + command} Bayu Pratama`)
    
    try {
        let json = await fetchData(global.API("ryhar", "/internet/pddikti", { query: text, type: "mahasiswa" }, "apikey"))

        
        if (!json.success) return m.reply(json.message || "Terjadi kesalahan pada server")
        if (!json.data || !json.data.mahasiswa || json.data.mahasiswa.length === 0) return m.reply("Mahasiswa tidak ditemukan!")
        
        let teks = json.data.mahasiswa.map(v => 
            `• *Nama:* ${v.nama}\n• *NIM:* ${v.nim}\n• *Universitas:* ${v.nama_pt} ${v.sinkatan_pt ? `(${v.sinkatan_pt})` : ""}\n• *Prodi:* ${v.nama_prodi}`
        ).join("\n\n──────────────────\n\n")
        
        m.reply(teks.trim())
    } catch (e) {
        m.reply("Terjadi kesalahan saat memproses permintaan.")
    }
}
handler.help = ["mahasiswa"]
handler.tags = ["info"]
handler.command = /^(mahasiswa)$/i
export default handler 