import nodemailer from "nodemailer"

let handler = async (m, { conn, usedPrefix, command, text, senderKey }) => {
  if (!conn.verif) conn.verif = {}

  const email = (text || "").trim().toLowerCase()
  if (!email) {
    return m.reply(`Masukkan alamat email.\n\nContoh:\n${usedPrefix + command} contoh@gmail.com`)
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return m.reply("Format email tidak valid.")
  }

  const users = global.db.data.users || {}
  const botUsers = global.db.data.bots?.users || {}
  const currentUser = users[senderKey]

  const dataUser = Object.keys(users).find((v) => users[v]?.email?.toLowerCase() === email && users[v]?.verif)
  const dataBot = Object.keys(botUsers).find((v) => botUsers[v]?.email?.toLowerCase() === email && botUsers[v]?.verif)

  if (!dataUser && !dataBot) {
    return m.reply("Tidak dapat menemukan email yang terverifikasi di database.")
  }

  if ((dataUser && dataUser === senderKey) || (dataBot && dataBot === senderKey)) {
    return m.reply("Tidak dapat login ke akun sendiri.")
  }

  if (currentUser?.email && currentUser?.verif) {
    return m.reply(`Kamu belum logout dari akun saat ini. Silakan logout terlebih dahulu menggunakan *${usedPrefix}logout*.`)
  }

  if (senderKey in conn.verif && Date.now() - conn.verif[senderKey].lastCode < 60000) {
    return m.reply("Silakan tunggu 1 menit untuk meminta kode kembali.")
  }

  const transport = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.GOOGLE_EMAIL,
      pass: process.env.GOOGLE_PASSWORD,
    },
  })

  const code = generateVerificationCode()
  const mailOptions = createMailOptions(email, conn.user.name, code, conn.user.jid.split("@")[0])

  try {
    await transport.sendMail(mailOptions)
    await m.reply("Email verifikasi login berhasil dikirim.\nKode berlaku selama 3 menit. Silakan periksa inbox atau spam.")
    conn.verif[senderKey] = {
      codeEmail: code,
      login: email,
      lastCode: Date.now(),
    }
  } catch (err) {
    console.error(err)
    m.reply("Gagal mengirim email login. Pastikan email valid dan konfigurasi bot sudah benar.")
  }
}

handler.help = ["login"]
handler.tags = ["xp"]
handler.command = /^(login)$/i
handler.disabled = !global.features.google

export default handler

function generateVerificationCode(length = 6) {
  const characters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"
  let verificationCode = ""
  for (let i = 0; i < length; i++) {
    const randomIndex = Math.floor(Math.random() * characters.length)
    verificationCode += characters[randomIndex]
  }
  return verificationCode
}

function createMailOptions(email, botName, code, waLink) {
  const senderEmail = process.env.GOOGLE_EMAIL || "no-reply@gmail.com"
  return {
    from: senderEmail,
    to: email,
    subject: `${botName} Email Verification Code`,
    text: `Kode verifikasi login Anda: ${code}`,
    html: `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <style>
        body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            background-color: #f4f4f9;
            color: #333;
            margin: 0;
            padding: 0;
            display: flex;
            justify-content: center;
            align-items: center;
            height: 100vh;
        }
        .container {
            background-color: #fff;
            border-radius: 8px;
            box-shadow: 0 4px 8px rgba(0, 0, 0, 0.1);
            padding: 30px;
            max-width: 400px;
            text-align: center;
        }
        #heading {
            font-size: 24px;
            margin-bottom: 20px;
            color: #2c3e50;
        }
        #verification-code {
            background-color: #3498db;
            color: #ffffff;
            padding: 20px;
            font-size: 32px;
            margin: 20px 0;
            border-radius: 8px;
            letter-spacing: 2px;
        }
        #link a {
            color: #3498db;
            text-decoration: none;
            font-weight: bold;
        }
        #link a:hover {
            text-decoration: underline;
        }
        #note {
            margin-top: 20px;
            font-size: 14px;
            color: #e74c3c;
        }
    </style>
</head>
<body>
    <div class="container">
        <div id="heading">
            Here is Your Email Verification Code
        </div>
        <div id="verification-code">
            <strong>${code}</strong>
        </div>
        <div id="link">
            Or <a href="https://wa.me/${waLink}?text=${code}">Click Here</a>
        </div>
        <div id="note">
            Note: Code will expire in 3 minutes! Do not share this code with anyone.
        </div>
    </div>
</body>
</html>`,
  }
}
