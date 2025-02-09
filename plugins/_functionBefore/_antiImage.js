export async function before(m, { conn }) {
    if (m.mtype == "imageMessage") {
        console.log("foto nihh") 
    }
}