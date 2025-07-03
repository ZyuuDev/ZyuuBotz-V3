import { toDataURL } from 'qrcode'

const calculateCRC16 = (str) => {
    let crc = 0xFFFF
    for (const c of str) {
        crc ^= c.charCodeAt(0) << 8
        for (let i = 0; i < 8; i++) {
            crc = (crc & 0x8000) ? (crc << 1) ^ 0x1021 : crc << 1
        }
    }
    return ((crc & 0xFFFF).toString(16).toUpperCase()).padStart(4, '0')
}

const createPayment = async (amount, qrStatic) => {
    const qrisData = qrStatic.slice(0, -4)
    const [header, payload] = qrisData.split('5802ID')
    const amountStr = amount.toString()
    const uang = `54${amountStr.length.toString().padStart(2, '0')}${amountStr}`
    const result = `${header}${uang}5802ID${payload}${calculateCRC16(`${header}${uang}${payload}`)}`
    const qrCode = await toDataURL(result, { scale: 8 })

    return {
        qrCode,
        amount
    }
}

export default createPayment