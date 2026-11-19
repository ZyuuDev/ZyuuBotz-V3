# ZyuuBotz — Project Structure & Agent Rules

## Agent Rules

> Baca seluruh bagian ini sebelum membuat atau memodifikasi file apapun.

### 1. Gunakan Fungsi yang Sudah Ada

Sebelum membuat fungsi baru, cek terlebih dahulu:

- `lib/func.js` — utility umum (`toRupiah`, `timeAgo`, `msToTime`, `delay`, `capitalize`, `isNumber`, `groups`, `ensureDefaults`, dll)
- `lib/schema.js` — default values untuk semua entitas DB (users, chats, member, settings, bots)
- `lib/converter.js` — konversi media (audio, video, buffer)
- `lib/scrape.js` — semua fungsi scraping eksternal
- `lib/transaksi.js` — logika transaksi (QRIS, deposit, pembayaran)
- `lib/autoScedule.js` — semua cron/scheduler, backup (SC & DB), notifikasi terjadwal
- `lib/downloadFile.js` — download file dari URL
- `lib/uploadFile.js` — upload file ke layanan eksternal
- `lib/sticker.js` — pembuatan stiker
- `lib/levelling.js` — sistem exp & level
- `lib/checkUser.js` — validasi user
- `lib/digiflazz.js` — API Digiflazz (produk, saldo, order)
- `lib/midtrans.js` — pembuatan QRIS via Midtrans
- `lib/panel.js` — operasi panel hosting
- `lib/helper.js` — helper transaksi panel/digital
- `lib/simple.js` — ekstensi metode `conn` (sendMessage, reply, textList, textOptions, textInput, sendFile, dll)
- `lib/print.js` — format output ke terminal

### 2. Clean Code

- Tidak boleh menambahkan komentar `//`, `/* */`, atau JSDoc apapun
- Tidak ada dead code atau fungsi yang tidak dipakai
- Tidak ada variabel yang dideklarasikan tapi tidak digunakan
- Gunakan `const` untuk nilai yang tidak berubah, `let` untuk yang bisa berubah
- Hindari nesting lebih dari 3 level — gunakan early return
- Fungsi maksimal ~40 baris; pecah jika lebih
- Nama variabel dan fungsi harus deskriptif dan konsisten

### 3. Ikuti Struktur Penulisan Kode Plugin

Semua plugin mengikuti pola ini **tanpa pengecualian**:

```js
let handler = async (m, { conn, args, text, usedPrefix, command, senderKey, user, isOwner, isMods, isAdmin, isPrems }) => {
  // logika plugin
}

handler.help = ["nama_command"]
handler.tags = ["kategori"]
handler.command = /^(nama_command)$/i
handler.owner = true          // opsional
handler.mods = true           // opsional
handler.private = true        // opsional (hanya PC)
handler.botUtama = true       // opsional (hanya bot utama)
handler.premium = true        // opsional
handler.group = true          // opsional (hanya di grup)

export default handler
```

### 4. Plugin Context Variables

Variabel yang tersedia dari parameter ke-2 handler (`{ ... }`):

| Variabel | Tipe | Keterangan |
|---|---|---|
| `senderKey` | `string` | JID pengirim — **gunakan ini, bukan `m.sender`** |
| `conn` | `object` | Objek koneksi WhatsApp (Baileys) |
| `user` | `object` | `global.db.data.users[senderKey]` — data user pengirim |
| `args` | `string[]` | Array argumen setelah command (split spasi) |
| `text` | `string` | Teks setelah command (raw, tanpa split) |
| `usedPrefix` | `string` | Prefix yang digunakan (`.`, `!`, dll) |
| `command` | `string` | Command yang diketik (tanpa prefix) |
| `isOwner` | `boolean` | Apakah pengirim adalah owner |
| `isMods` | `boolean` | Apakah pengirim adalah moderator |
| `isAdmin` | `boolean` | Apakah pengirim adalah admin grup |
| `isPrems` | `boolean` | Apakah pengirim adalah premium user |

**Properti penting dari `m`:**

| Properti | Keterangan |
|---|---|
| `m.chat` | JID chat (grup atau PC) |
| `m.isGroup` | Boolean apakah pesan dari grup |
| `m.name` | Nama pengirim (tidak terdaftar) |
| `m.text` | Isi teks pesan (termasuk command) |
| `m.quoted` | Pesan yang di-reply (jika ada) |
| `m.quoted.text` | Teks dari pesan yang di-reply |
| `m.quoted.sender` | JID pengirim pesan yang di-reply |
| `m.reply(text)` | Shortcut balas pesan |

### 5. Penamaan File Plugin

Format: `[kategori]-[nama].js`

Contoh: `topup-deposit.js`, `mods-backupsc.js`, `info-toperror.js`

### 6. Penambahan Cron / Scheduler

- Semua fungsi scheduler (backup, notif, pengecekan berkala) didefinisikan di `lib/autoScedule.js`
- Semua cron job didaftarkan di `main.js` menggunakan `node-cron`
- **Jangan** menggunakan `setInterval` untuk scheduling — gunakan cron
- Untuk fitur backup: gunakan `runBackup()` / `runBackupDB()` dari `autoScedule.js`

### 7. Database

- Seluruh data persisten disimpan di `global.db.data`
- Struktur utama:
  - `global.db.data.users[jid]` — data per user
  - `global.db.data.chats[jid]` — setting per chat/grup
  - `global.db.data.bots` — setting global bot (satu objek)
  - `global.db.data.settings[jid]` — setting per sesi bot
  - `global.db.data.stats` — statistik penggunaan plugin
- Default nilai baru harus ditambahkan di `lib/schema.js` pada objek default yang sesuai
- Inisialisasi menggunakan `ensureDefaults(target, defaults)` dari `lib/func.js`
- Field dinamis seperti `name` dan `created` di-override di `handler.js` saat init

### 8. Error Handling

- Selalu wrap operasi eksternal (API, file IO) dengan `try/catch`
- Jangan swallow error — minimal `console.error()`
- Kirim pesan error yang informatif ke user jika relevan
- Gunakan `.catch(console.error)` untuk promise yang tidak perlu di-await

### 9. Telegram & Pengiriman File

- Gunakan `sendToTelegram(filepath, caption)` dari `lib/autoScedule.js`
- Konfigurasi via `.env`: `BOT_TELE_TOKEN` dan `TELE_CHAT_ID`
- Pengiriman WhatsApp menggunakan `conn.sendFile(jid, path, filename, caption, m)`

### 10. Penulisan Pesan & Caption Bot

- **Minimalkan penggunaan emoticon/emoji** berlebihan pada setiap pesan atau caption yang dikirim oleh bot.
- Teks balasan harus menggunakan tata bahasa yang jelas, lugas, profesional, dan **mudah dimengerti oleh user**.
- Gunakan formatting markdown WA (`*bold*`, `_italic_`, dll) dengan rapi untuk memperjelas informasi, tanpa harus bergantung pada emoticon.

---

## Struktur Folder & File

```
zyuubotz/
├── .env                        # Variabel lingkungan (token, API key, timezone, dll)
├── .env.example                # Template .env
├── config.js                   # Konfigurasi global bot (owner, prefix, nama, dll)
├── index.js                    # Entry point — inisialisasi koneksi WhatsApp
├── main.js                     # Loop utama — cron jobs, event handler (connection, message)
├── handler.js                  # Handler pesan — routing plugin, inisialisasi DB, validasi user
├── server.js                   # HTTP server (health check / webhook)
├── database.json               # Database JSON (low-db) — data persisten
│
├── lib/                        # Library & utilitas inti
│   ├── simple.js               # Ekstensi conn: reply, sendFile, textList, textOptions, textInput, dll
│   ├── func.js                 # Utility umum: toRupiah, timeAgo, msToTime, delay, capitalize, groups, isNumber, ensureDefaults
│   ├── schema.js               # Default values DB: USER_DEFAULTS, CHAT_DEFAULTS, MEMBER_DEFAULTS, SETTINGS_DEFAULTS, BOT_DEFAULTS
│   ├── autoScedule.js          # Semua cron function: backup SC/DB, sholat, gempa, saham, crypto, sewa, premium
│   ├── scrape.js               # Semua fungsi scraping: downloader, AI, search, info, dll
│   ├── transaksi.js            # Logika transaksi: QRIS, deposit, panel, digital, premium
│   ├── converter.js            # Konversi media: audio, video, image, buffer, stiker
│   ├── handler.js              → (bukan lib) lihat root
│   ├── digiflazz.js            # API Digiflazz: listHarga, getProduk, cekSaldo, transaksiPLN/PULSA/dll
│   ├── midtrans.js             # Buat QRIS via Midtrans: createQris()
│   ├── panel.js                # Operasi panel hosting (Pterodactyl): create server, renew, dll
│   ├── helper.js               # Helper transaksi: processPanelPurchase, processPremiumPurchase, dll
│   ├── database.js             # Adapter JSON database (low-db)
│   ├── mongoDB.js              # Adapter MongoDB (opsional cloud DB)
│   ├── cloudDBAdapter.js       # Adapter cloud DB abstraksi
│   ├── downloadFile.js         # Download file dari URL ke buffer/disk
│   ├── uploadFile.js           # Upload file ke layanan eksternal
│   ├── sticker.js              # Pembuatan stiker WhatsApp
│   ├── levelling.js            # Sistem EXP & level naik
│   ├── checkUser.js            # Validasi & cek user (premium, banned, dll)
│   ├── jadibot.js              # Logika jadibot (multi-session sub-bot)
│   ├── connectJadibot.js       # Koneksi session jadibot
│   ├── plugins.js              # Loader & registry plugin
│   ├── print.js                # Format terminal output
│   ├── store.js                # Store media (gambar, video) ke disk
│   ├── storeMedia.js           # Helper store media dari pesan WA
│   ├── chart.js                # Generate chart (saham, crypto)
│   ├── createAzanImage.js      # Generate gambar jadwal adzan
│   ├── primbon.js              # Data & logika fitur primbon
│   ├── tictactoe.js            # Logic game TicTacToe
│   ├── ulartangga.js           # Logic game Ular Tangga
│   ├── werewolf.js             # Logic game Werewolf
│   └── sambung-kata.js         # Logic game Sambung Kata
│
├── plugins/                    # Semua plugin command bot
│   ├── _functionBefore/        # Plugin yang dijalankan sebelum handler utama (middleware)
│   ├── ai/                     # Fitur AI: chatbot, image generation, upscale, cover, dll
│   ├── anime/                  # Fitur anime: karakter, komiku, top anime, dll
│   ├── audio/                  # Fitur audio processing
│   ├── database/               # Command database: listcmd, dll
│   ├── downloader/             # Downloader: TikTok, YouTube, IG, Facebook, Mega, dll
│   ├── exp/                    # Sistem EXP: login harian, profile, leaderboard
│   ├── film/                   # Film: drama China, dll
│   ├── fun/                    # Konten hiburan
│   ├── game/                   # Game: tebak-tebakan, tictactoe, akinator, chess, dll
│   ├── genshin/                # Fitur Genshin Impact
│   ├── group/                  # Manajemen grup: kick, link, welcome, absen, dll
│   ├── info/                   # Info sistem: server, speed, limit, toperror, panelku, dashboard, dll
│   ├── internet/               # Internet: search, fetch, lyrics, google, dll
│   ├── islam/                  # Konten islami: adzan, ayat, kisah nabi, doa, dll
│   ├── jadibot/                # Fitur jadibot: start, stop, list
│   ├── kerang/                 # Fitur kerang ajaib
│   ├── main/                   # Plugin utama: menu, premium info
│   ├── maker/                  # Generator gambar: meme, efek, dll
│   ├── moderator/              # Khusus moderator: backup SC/DB, exec, database, getfile, dll
│   ├── news/                   # Berita: CNBC, dll
│   ├── nsfw/                   # Konten NSFW (toggle via tool-enable)
│   ├── nulis/                  # Nulis kreatif: puisi, cerita, dll
│   ├── owner/                  # Khusus owner: exec, grouplist, setdelay, dll
│   ├── premium/                # Fitur premium: HD video, upscale, dll
│   ├── primbon/                # Primbon: zodiak, mimpi, nama, kecocokan, dll
│   ├── quotes/                 # Kutipan: motivasi, galau, pantun, renungan
│   ├── rpg/                    # Game RPG: saham, crypto, dungeon, kerja, mancing, dll
│   ├── search/                 # Pencarian: Pinterest, resep, dll
│   ├── sound/                  # Sound: play audio, Spotify, dll
│   ├── stalking/               # Stalking profil WA, dll
│   ├── sticker/                # Stiker: buat, efek, toimg, telegram, dll
│   ├── store/                  # Fitur toko/store
│   ├── tool/                   # Tools: enable/disable fitur, translate, base64, calc, react, dll
│   └── topup/                  # Topup & transaksi: deposit, order, panel, perpanjang, history, dll
│
├── json/                       # Data JSON statis untuk game & konten
│   ├── premiumPrice.json       # Harga paket premium
│   ├── sewaPrice.json          # Harga sewa bot
│   ├── panelPrice.json         # Harga paket panel hosting
│   ├── saham.json              # Data saham
│   ├── crypto.json             # Data crypto
│   ├── command.json            # Daftar command (cache)
│   └── [game data].json        # Data game (tebak-tebakan, kbbi, dll)
│
├── media/                      # Aset media statis (gambar, font, template)
│   ├── font/                   # Font untuk image generation
│   ├── Aesthetic/              # Template gambar estetik
│   └── kertas/                 # Template kertas / stiker
│
├── src/                        # Sumber daya tambahan (font, template rendering)
├── store/                      # Cache media yang di-store dari pesan WA
└── tmp/                        # File sementara (zip backup, download, dll) — dibersihkan otomatis
```

---

## Key Functions Reference

### `lib/func.js`
| Fungsi | Kegunaan |
|---|---|
| `toRupiah(n)` | Format angka ke format Rupiah |
| `timeAgo(ms)` | Format timestamp ke "x menit lalu" |
| `msToTime(ms)` | Format ms ke "H jam M menit" |
| `delay(ms)` | Promise sleep |
| `capitalize(str)` | Kapitalkan huruf pertama tiap kata |
| `isNumber(n)` | Cek apakah string adalah angka |
| `groups(conn)` | Ambil semua JID grup dari koneksi |
| `toSHA256(str)` | Hash SHA256 |
| `ensureDefaults(target, defaults)` | Assign default values ke objek target jika belum ada |

### `lib/schema.js`
| Export | Kegunaan |
|---|---|
| `USER_DEFAULTS` | Default values untuk user baru |
| `NEW_USER_OVERRIDES` | Override untuk user pertama kali (potion, apel) |
| `CHAT_DEFAULTS` | Default values untuk chat/grup baru |
| `NEW_CHAT_OVERRIDES` | Override untuk chat pertama kali (teks) |
| `MEMBER_DEFAULTS` | Default values untuk member grup |
| `SETTINGS_DEFAULTS` | Default values untuk settings bot |
| `BOT_DEFAULTS` | Default values untuk bots global |
| `NEW_BOT_DEFAULTS` | BOT_DEFAULTS + cached JSON (crypto, stock, saham, rumah) |
| `cachedSahamJson` | Cached `json/saham.json` |
| `cachedCryptoJson` | Cached `json/crypto.json` |
| `cachedStockJson` | Cached `json/stock.json` |
| `cachedRumahJson` | Cached `json/rumah.json` |

### `lib/autoScedule.js`
| Fungsi | Kegunaan |
|---|---|
| `runBackup(conn, chat, m, target)` | Backup script folder → kirim ke `wa`/`tele`/`both` |
| `runBackupDB(conn, chat, m, target)` | Backup database.json → kirim ke `wa`/`tele`/`both` |
| `checkBackupSC(conn)` | Cek jadwal & jalankan auto backup SC (dipanggil dari cron) |
| `checkBackupDB(conn)` | Cek jadwal & jalankan auto backup DB (dipanggil dari cron) |
| `sendToTelegram(filepath, caption)` | Kirim file ke Telegram via Bot API |
| `Backup()` | Bersihkan file backup zip lama di root |
| `clearTmp()` | Bersihkan folder `tmp/` |
| `checkSewa(conn)` | Cek & kirim notif sewa bot expired |
| `checkPremium(conn)` | Cek & kirim notif premium expired |
| `checkGempa(conn)` | Cek gempa terbaru dari BMKG |
| `checkSholat(conn)` | Kirim notif waktu sholat |
| `checkPembayaran(conn)` | Cek status pembayaran QRIS pending |
| `cekExpiredPanel()` | Cek & hapus panel server yang expired |
| `checkPengingat(conn)` | Kirim reminder terjadwal ke user |
| `updateSaham()` | Update harga saham (market simulation) |
| `updateCrypto()` | Update harga crypto (market simulation) |
| `cekSaldoDG()` | Cek saldo Digiflazz & notif jika rendah |
| `openAndCloseGC(conn)` | Buka/tutup grup otomatis sesuai jadwal |

### `lib/simple.js` (metode `conn`)
| Metode | Kegunaan |
|---|---|
| `conn.reply(jid, text, m)` | Balas pesan |
| `conn.sendFile(jid, path, filename, caption, m)` | Kirim file |
| `conn.textList(jid, caption, img, rows, m)` | Kirim list interaktif |
| `conn.textOptions(jid, caption, img, buttons, m)` | Kirim pilihan tombol |
| `conn.textInput(jid, caption, img, cmd, m)` | Kirim form input |
| `conn.getName(jid)` | Ambil nama kontak |
| `conn.sendMessage(jid, content)` | Kirim pesan raw |

### `lib/transaksi.js`
| Fungsi | Kegunaan |
|---|---|
| `processQrisPayment(...)` | Proses pembayaran QRIS |
| `processDepositPayment(...)` | Proses pembayaran via deposit |
| `processPanelPurchase(...)` | Proses pembelian panel |
| `processPremiumPurchase(...)` | Proses pembelian premium |
| `processPremiumPPJ(...)` | Proses perpanjang premium |
| `processPanelPPJ(...)` | Proses perpanjang panel |
| `databaseMutex` | Mutex untuk akses database concurrent |

---

## `global.API` — Pembuatan URL API

Semua pemanggilan API eksternal **wajib** menggunakan `global.API` agar base URL dan API key dikelola terpusat dari `config.js`.

### Signature

```js
global.API(name, path, query, apikeyqueryname)
```

| Parameter | Tipe | Keterangan |
|---|---|---|
| `name` | `string` | Nama shorthand API (dari `config.APIs`) atau URL lengkap |
| `path` | `string` | Path endpoint, contoh: `"/maker/brat"` |
| `query` | `object` | Query parameter sebagai object `{ key: value }` |
| `apikeyqueryname` | `string` | Nama key untuk API key (opsional), contoh: `"apikey"` |

Fungsi ini mengembalikan **URL string** siap pakai.

### API yang Terdaftar (`config.js`)

| Shorthand | Base URL |
|---|---|
| `"ryhar"` | `https://api.ryhar.my.id` |

> API baru didaftarkan di `global.config.APIs` dan key-nya di `global.config.APIKeys` pada `config.js`.

### Contoh Penggunaan

```js
const url = global.API("ryhar", "/maker/brat", { text: "hello" }, "apikey")
const res = await fetchData(url)

const url2 = global.API("https://enka.network", `/api/uid/${number}`)
const res2 = await fetch(url2)
```

### Aturan

- **Jangan** hardcode URL API langsung — selalu gunakan `global.API()`
- Untuk API publik tanpa key, cukup lewatkan 2 parameter: `global.API("https://domain.com", "/path")`
- Untuk API dengan key, selalu gunakan shorthand yang terdaftar dan sertakan `"apikey"` sebagai argumen ke-4
- Gunakan `fetchData` dari `lib/func.js` untuk fetch + parse JSON sekaligus

---

## Environment Variables (`.env`)

| Key | Kegunaan |
|---|---|
| `BOT_TELE_TOKEN` | Token bot Telegram (untuk backup) |
| `TELE_CHAT_ID` | Chat ID Telegram tujuan backup |
| `TIMEZONE` | Timezone (contoh: `Asia/Jakarta`) |
| `DIGIFLAZZ_USERNAME` | Username Digiflazz |
| `DIGIFLAZZ_APIKEY` | API key Digiflazz |
| `MIDTRANS_SERVER_KEY` | Server key Midtrans |
| `MIDTRANS_CLIENT_KEY` | Client key Midtrans |

---

## Database Structure (`global.db.data`)

```
global.db.data
├── users
│   └── [jid]
│       ├── deposit         # Saldo deposit
│       ├── rank            # Rank user
│       ├── exp             # Experience points
│       ├── level           # Level user
│       ├── limit           # Limit penggunaan harian
│       ├── limitjb         # Limit hari jadibot
│       ├── premium         # Expired timestamp premium
│       ├── registered      # Boolean terdaftar
│       ├── name            # Nama terdaftar
│       ├── email           # Email terdaftar
│       ├── historyTrx[]    # Riwayat transaksi
│       ├── autodownload    # Boolean auto download
│       └── autolevelup     # Boolean notif level up
│
├── chats
│   └── [jid]
│       ├── welcome         # Boolean sambutan
│       ├── antiBot         # Boolean anti bot
│       ├── antiLinks       # Boolean anti link
│       ├── antiTagSW       # Boolean anti tag status
│       ├── antiVn          # Boolean anti voice note
│       ├── antiImage       # Boolean anti gambar
│       ├── antiSticker     # Boolean anti stiker
│       ├── antiBadword     # Boolean anti kata kasar
│       ├── antiToxic       # Boolean anti toxic
│       ├── antidelete      # Boolean anti delete
│       ├── notifAdzan      # Boolean notif adzan
│       ├── notifgempa      # Boolean notif gempa
│       ├── adminOnly       # Boolean only admin
│       ├── rpg             # Boolean fitur RPG
│       ├── game            # Boolean fitur game
│       └── nsfw            # Boolean konten NSFW
│
├── bots                    # Setting global bot (satu objek)
│   ├── backupInterval      # Interval auto backup SC (jam, 0 = off)
│   ├── backupDBInterval    # Interval auto backup DB (jam, 0 = off)
│   ├── lastBackupSC        # Timestamp backup SC terakhir
│   ├── lastBackupDB        # Timestamp backup DB terakhir
│   ├── gempaDateTime       # DateTime gempa terakhir (BMKG)
│   └── transaksi{}         # Map refID → status transaksi QRIS
│
├── settings
│   └── [bot-jid]
│       ├── composing       # Boolean tampilkan mengetik
│       ├── autoread        # Boolean auto read pesan
│       ├── noerror         # Boolean sembunyikan error
│       ├── rpg             # Boolean RPG global
│       ├── nsfw            # Boolean NSFW global
│       ├── game            # Boolean game global
│       ├── anticall        # Boolean tolak panggilan
│       ├── button          # Boolean aktifkan button
│       └── loading         # Boolean loading indicator
│
└── stats
    └── [plugin-path]
        ├── total           # Total dipanggil
        ├── success         # Total sukses
        ├── last            # Timestamp terakhir dipanggil
        ├── lastSuccess     # Timestamp terakhir sukses
        └── errors[]        # Max 10 log error terakhir
            ├── timestamp
            ├── sender
            ├── command
            └── message
```
