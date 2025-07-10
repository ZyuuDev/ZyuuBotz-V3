import { toDataURL } from 'qrcode'

function convertCRC16(str) {
    let crc = 0xffff
    const strlen = str.length

    for (let c = 0; c < strlen; c++) {
        crc ^= str.charCodeAt(c) << 8

        for (let i = 0; i < 8; i++) {
            if (crc & 0x8000) {
                crc = (crc << 1) ^ 0x1021
            } else {
                crc = crc << 1
            }
        }
    }

    let hex = (crc & 0xffff).toString(16).toUpperCase()
    hex = ("000" + hex).slice(-4)

    return hex
}

const createPayment = async (amount, qrStatic) => {
    let qrisData = qrStatic

    qrisData = qrisData.slice(0, -4)
    const step1 = qrisData.replace("010211", "010212")
    const step2 = step1.split("5802ID")

    const amountStr = amount.toString()
    let uang = "54" + ("0" + amountStr.length).slice(-2) + amountStr
    uang += "5802ID"

    const result = step2[0] + uang + step2[1] + convertCRC16(step2[0] + uang + step2[1])
    const qrCode = await toDataURL(result, { scale: 8 })

    return {
        qrCode,
        amount,
        qrisData: result
    }
}

export default createPayment