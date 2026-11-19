# ZyuuBotz - System Documentation

Dokumen ini berisi pemetaan seluruh direktori dan penjelasan lengkap mengenai setiap file `.js` yang ada di dalam proyek **ZyuuBotz**.

---

## 📂 1. Direktori Root (Utama)

- **`config.js`** : Konfigurasi global (owner, prefix, nama bot, API keys, sticker watermark).
- **`handler.js`** : Inti pemrosesan pesan masuk. Menangani validasi user (banned/premium) dan me-routing command ke folder `plugins/`.
- **`index.js`** : Entry point bot (`npm start`). Memuat bot dengan fitur cluster/fork dan auto-restart.
- **`main.js`** : Inisialisasi koneksi Baileys, memuat plugin, dan mendaftarkan cron jobs (scheduler).
- **`server.js`** : Server Express untuk health check (ping) dan endpoint Webhook Midtrans.
- **`test.js`** : Skrip pengujian internal untuk mengecek *syntax error* di seluruh file.

---

## 📂 2. Direktori `lib/` (Library Inti)

- **`akinator.js`** : Library klien API Akinator.
- **`autoScedule.js`** : Fungsi scheduler (auto-backup, sholat, gempa, saham, expired sewa).
- **`builder.js`** : Message Builder untuk pesan interaktif (Carousel, Button).
- **`chart.js`** : Generator grafik saham/crypto.
- **`checkUser.js`** : Validasi status user (premium/owner).
- **`cloudDBAdapter.js`** : Adapter untuk cloud database.
- **`converter.js`** : Konversi file media (audio/video/image) via ffmpeg.
- **`createAzanImage.js`** : Pembuatan gambar jadwal sholat dinamis.
- **`customLogger.js`** : Konfigurasi logger Pino yang lebih rapi.
- **`database.js`** : Adapter lowdb untuk `database.json`.
- **`digiflazz.js`** : Integrasi API Digiflazz (PPOB, cek saldo, order).
- **`downloadFile.js`** : Mengunduh file dari URL ke disk/buffer.
- **`envCheck.js`** : Pengecekan `.env` saat startup.
- **`func.js`** : Utilitas umum (`toRupiah`, `timeAgo`, `delay`, dll).
- **`helper.js`** : Helper logika transaksi (premium, panel).
- **`levelling.js`** : Kalkulasi EXP dan Leveling RPG.
- **`midtrans.js`** : Generator QRIS Midtrans.
- **`mongoDB.js`** : Adapter koneksi MongoDB.
- **`panel.js`** : Operasi API Pterodactyl Panel Store (paket, order, power, perpanjang).
- **`plugins.js`** : Plugin loader & watcher (hot reload).
- **`primbon.js`** : Data primbon dan ramalan.
- **`print.js`** : Formatter output log terminal (menggunakan chalk).
- **`rpgCooldown.js`** : Pengelola cooldown game RPG.
- **`sambung-kata.js`**, **`tictactoe.js`**, **`ulartangga.js`**, **`werewolf.js`** : Logika inti mini games.
- **`schema.js`** : Default JSON object (User, Chat, Setting).
- **`scrape.js`** : Kumpulan fungsi web scraping dan downloader.
- **`simple.js`** : Ekstensi metode WhatsApp (conn.reply, conn.sendFile).
- **`sticker.js`** : Pembuatan stiker dengan exif watermark.
- **`store.js`** & **`storeMedia.js`** : In-memory chat/media caching.
- **`transaksi.js`** : Eksekusi logika pembayaran dan mutex transaksi.
- **`uploadFile.js`** : Upload file lokal ke cloud hosting sementara.

---

## 📂 3. Direktori `plugins/` (Command Bot)

Folder ini berisi semua modul plugin yang dibagi berdasarkan kategorinya.

### 🔹 `_functionBefore/` (Middleware)
Berisi skrip yang dieksekusi **sebelum** command diproses (Middleware pasif).
- **File:** `_afk.js`, `_ai.js`, `_antibadword.js`, `_antiBot.js`, `_antibug.js`, `_anticall.js`, `_antiCustomText.js`, `_antiImage.js`, `_antilink.js`, `_antisticker.js`, `_antitagsw.js`, `_antitoxic.js`, `_antiviewonce.js`, `_antiVn.js`, `_autodownload.js`, `_autolevelup.js`, `_cekVerifCode.js`, `_checkBanned.js`, `_cmdWithMedia.js`, `_dungeon.js`, `_durability.js`, `_getMsg.js`, `_handleLid.js`, `_handleLidv2.js`, `_img2pdf.js`, `_replyTextNew.js`, `_suspendInvest.js`, `_tradeConfirm.js`, `_updateNotifAdzan.js`, `_userRank.js`.
- **Fungsi:** Mendeteksi link/badword, auto-baca pesan, manajemen AFK, handle RPG otomatis, dll.

### 🔹 `ai/`
Fitur Artificial Intelligence.
- **File:** `ai-chat.js`, `ai-cover.js`, `ai-instrument.js`, `ai-lepton.js`, `ai-nvidia.js`, `ai-removebg.js`, `ai-removetext.js`, `ai-speech.js`, `ai-upscale.js`.
- **Fitur:** Chatbot, upscale gambar, hapus background, AI cover/musik.

### 🔹 `anime/`
Informasi dan gambar terkait Anime.
- **File:** `anime-bluearchive.js`, `anime-character.js`, `anime-cosplay.js`, `anime-husbu.js`, `anime-info.js`, `anime-komikcast.js`, `anime-komiku.js`, `anime-loli.js`, `anime-manga.js`, `anime-neko.js`, `anime-nimegami.js`, `anime-otakudesu.js`, `anime-samehadaku.js`, `anime-topanime.js`, `anime-topmanga.js`, `anime-waifu.js`, `anime-wganime.js`.

### 🔹 `audio/`
Manipulasi Audio.
- **File:** `audio-cut.js`, `audio-effect.js`, `audio-tomp3.js`, `audio-toptt.js`.

### 🔹 `database/`
Manajemen command dalam database.
- **File:** `database-cmd.js`, `database-lockcmd.js`.

### 🔹 `downloader/`
Unduh media dari berbagai platform sosial.
- **File:** `downloader-facebook.js`, `downloader-gdrive.js`, `downloader-gitclone.js`, `downloader-ig.js`, `downloader-likee.js`, `downloader-mediafire.js`, `downloader-mega.js`, `downloader-pixeldrain.js`, `downloader-sfile.js`, `downloader-smule.js`, `downloader-snackvideo.js`, `downloader-soundcloud.js`, `downloader-tiktok.js`, `downloader-twitter.js`, `downloader-ytaudio.js`, `downloader-ytvideo.js`.

### 🔹 `exp/`
Sistem User & Leveling.
- **File:** `exp-ceksn.js`, `exp-daftar.js`, `exp-levelup.js`, `exp-login.js`, `exp-logout.js`, `exp-profile.js`, `exp-rename.js`, `exp-unreg.js`, `exp-verif.js`.

### 🔹 `fun/`
Minigame dan Fitur Hiburan/Random.
- **File:** `fun-angka.js`, `fun-cantikcek.js`, `fun-cekkhodam.js`, `fun-ceksifat.js`, `fun-dare.js`, `fun-dimanakah.js`, `fun-gantengcek.js`, `fun-iqtest.js`, `fun-jadian.js`, `fun-masadepan.js`, `fun-myultah.js`, `fun-namaninja.js`, `fun-namapurba.js`, `fun-pacar.js`, `fun-putus.js`, `fun-sipaling.js`, `fun-suit.js`, `fun-suitpvp.js`, `fun-suitpvp_ans.js`, `fun-tebakumur.js`, `fun-tembak.js`, `fun-terima.js`, `fun-tolak.js`, `fun-tololcek.js`, `fun-top.js`, `fun-truth.js`, `fun-ultah.js`, `fun-wibucek.js`.

### 🔹 `game/`
Game Tebak-tebakan Interaktif (Soal & Jawaban dipisah).
- **File:** `game-akinator.js`, `game-asahotak.js`, `game-caklontong.js`, `game-chess.js`, `game-family100.js`, `game-lengkapikalimat.js`, `game-math.js`, `game-siapakahaku.js`, `game-skata.js`, `game-susunkata.js`, `game-tebakanime.js`, `game-tebakbendera.js`, `game-tebakbom.js`, `game-tebakchara.js`, `game-tebakgambar.js`, `game-tebakgame.js`, `game-tebakhero.js`, `game-tebakhewan.js`, `game-tebakkata.js`, `game-tebakkimia.js`, `game-tebaklagu.js`, `game-tebaklirik.js`, `game-tebaklogo.js`, `game-tebakmakanan.js`, `game-tebaktebakan.js`, `game-tictactoe.js`, `game-ulartangga.js`, `game-werewolf.js` (beserta file `_ans.js` dan `_hint.js` nya).

### 🔹 `genshin/`
Informasi Genshin Impact.
- **File:** `genshin-buildgi.js`, `genshin-charagi.js`, `genshin-material.js`, `genshin-namecard.js`, `genshin-profilgi.js`, `genshin-weapon.js`.

### 🔹 `group/`
Manajemen Grup (Hanya bisa digunakan Admin/Bot Admin).
- **File:** `group-absen.js`, `group-banuser.js`, `group-blacklist.js`, `group-cekexpired.js`, `group-cekwarn.js`, `group-customtext.js`, `group-demote.js`, `group-gcsider.js`, `group-getbio.js`, `group-giveaway.js`, `group-hidetag.js`, `group-info.js`, `group-kick.js`, `group-link.js`, `group-modebot.js`, `group-poll.js`, `group-promote.js`, `group-revoke.js`, `group-setbye.js`, `group-setdesc.js`, `group-setnamegc.js`, `group-setNotifAdzan.js`, `group-setpp.js`, `group-settime.js`, `group-settings.js`, `group-setwelcome.js`, `group-simulate.js`, `group-tagall.js`, `group-unbanuser.js`, `group-unblacklist.js`, `group-upswgc.js`, `group-warn.js`.

### 🔹 `info/`
Informasi Bot dan Sistem.
- **File:** `info-bannedlist.js`, `info-cekbanned.js`, `info-dashboard.js`, `info-database.js`, `info-limit.js`, `info-listblock.js`, `info-listprem.js`, `info-mahasiswa.js`, `info-owner.js`, `info-runtime.js`, `info-sekolah.js`, `info-server.js`, `info-speed.js`, `info-speedtest.js`, `info-statserver.js`, `info-toperror.js`, `info-totalchat.js`, `info-totalchatgc.js`, `info-totalcommand.js`, `info-totalfitur.js`, `info-user.js`.

### 🔹 `internet/`
Pencarian Informasi di Internet.
- **File:** `internet-apk.js`, `internet-cecan.js`, `internet-cerpen.js`, `internet-cogan.js`, `internet-covid.js`, `internet-darkjoke.js`, `internet-fetch.js`, `internet-ghsearch.js`, `internet-gimage.js`, `internet-google.js`, `internet-groupsor.js`, `internet-GSMArena.js`, `internet-halodoc.js`, `internet-happymod.js`, `internet-infogempa.js`, `internet-jadwalbola.js`, `internet-jarak.js`, `internet-kbbi.js`, `internet-kuncigitar.js`, `internet-lyrics.js`, `internet-mcserver.js`, `internet-meme.js`, `internet-ppcp.js`, `internet-sinonim.js`, `internet-spesifikasi.js`, `internet-ssweb.js`, `internet-tahugasih.js`, `internet-tbh.js`, `internet-wallpaper.js`, `internet-wikipedia.js`.

### 🔹 `islam/`
Fitur Islami.
- **File:** `islam-asmaulhusna.js`, `islam-audiosurah.js`, `islam-ayatkursi.js`, `islam-bacaansholat.js`, `islam-doaharian.js`, `islam-jadwalsholat.js`, `islam-kisahnabi.js`, `islam-niatsholat.js`, `islam-tahlil.js`.

### 🔹 `kerang/` & `main/`
Kerang ajaib dan Fitur Menu Utama.
- **File:** `kerang-apakah.js`, `kerang-benarkah.js`, `kerang-bisakah.js`, `kerang-how.js`, `kerang-kapankah.js`, `kerang-kerangajaib.js`.
- **File:** `main-afk.js`, `main-jadibot.js`, `main-menu.js`, `main-premium.js`, `main-rating.js`, `main-setnumber.js`, `main-sewa.js`.

### 🔹 `maker/` & `nulis/`
Pembuatan gambar & Teks (Meme, Fake chat).
- **File:** `maker-carbon.js`, `maker-fakecall.js`, `maker-fakestory.js`, `maker-faketweet.js`, `maker-hornycard.js`, `maker-imagememe.js`, `maker-iqc.js`, `maker-itssostupid.js`, `maker-kitmeme.js`, `maker-lolice.js`, `maker-simpcard.js`, `maker-ytcomment.js`.
- **File:** `nulis-hartatahta.js`, `nulis-nulis.js`, `nulis-nulis2.js`.

### 🔹 `moderator/` & `owner/`
Alat Manajemen untuk Mod dan Owner.
- **File:** `mods-addcoin.js`, `mods-addprem.js`, `mods-backupdb.js`, `mods-backupsc.js`, `mods-clearsessions.js`, `mods-cleartmp.js`, `mods-database.js`, `mods-deletefile.js`, `mods-delexpired.js`, `mods-delprem.js`, `mods-exec.js`, `mods-exec2.js`, `mods-getdb.js`, `mods-getfile.js`, `mods-join.js`, `mods-resetchat.js`, `mods-resetuser.js`, `mods-restart.js`, `mods-restock.js`, `mods-savefile.js`, `mods-setexpired.js`, `mods-topupdash.js`.
- **File:** `owner-banchat.js`, `owner-block.js`, `owner-ceksaldopanel.js`, `owner-grouplist.js`, `owner-leavegc.js`, `owner-public.js`, `owner-self.js`, `owner-setbutton.js`, `owner-setdelay.js`, `owner-setppbot.js`, `owner-unbanchat.js`, `owner-upch.js`.

### 🔹 `news/`
Berita terkini.
- **File:** `news-antaranews.js`, `news-cnbc.js`, `news-dailynews.js`, `news-detiknews.js`, `news-inewstv.js`, `news-kontan.js`, `news-okezone.js`.

### 🔹 `nsfw/` & `premium/`
Fitur khusus Dewasa (NSFW) dan Premium.
- **File:** `nsfw-nhentai.js`, `nsfw-nhentais.js`, `nsfw-rule34.js`, `nsfw-xnxx.js`.
- **File:** `premium-cai.js`, `premium-hdvideo.js`, `premium-unbanwa.js`, `premium-upsw.js`.

### 🔹 `primbon/` & `quotes/`
Ramalan Jawa dan Kutipan.
- **File:** `primbon-artimimpi.js`, `primbon-artinama.js`, `primbon-hoki.js`, `primbon-kecocokan.js`, `primbon-nomorhoki.js`, `primbon-pernikahan.js`, `primbon-usaha.js`, `primbon-zodiac.js`.
- **File:** `quotes-anime.js`, `quotes-bacot.js`, `quotes-bucin.js`, `quotes-galau.js`, `quotes-gombal.js`, `quotes-hacker.js`, `quotes-islami.js`, `quotes-katabijak.js`, `quotes-motivasi.js`, `quotes-pantun.js`, `quotes-renungan.js`.

### 🔹 `rpg/`
Ekosistem Game RPG Lengkap (Sistem ekonomi, pekerjaan, dan item).
- **File:** `rpg-adventure.js`, `rpg-bankcek.js`, `rpg-banknabung.js`, `rpg-banktarik.js`, `rpg-bansos.js`, `rpg-berburu.js`, `rpg-berkebon.js`, `rpg-bet.js`, `rpg-betpvp.js`, `rpg-bonus.js`, `rpg-buah.js`, `rpg-bunuh.js`, `rpg-casino.js`, `rpg-collect.js`, `rpg-cook.js`, `rpg-craft.js`, `rpg-daily.js`, `rpg-dungeon.js`, `rpg-dura.js`, `rpg-eat.js`, `rpg-energy.js`, `rpg-feed.js`, `rpg-fighting.js`, `rpg-gajian.js`, `rpg-hackbank.js`, `rpg-heal.js`, `rpg-hour.js`, `rpg-hunt.js`, `rpg-inventory.js`, `rpg-invest.js`, `rpg-kandang.js`, `rpg-karung.js`, `rpg-kerja.js`, `rpg-kolam.js`, `rpg-leaderboard.js`, `rpg-lockbank.js`, `rpg-maling.js`, `rpg-mancing.js`, `rpg-membunuh.js`, `rpg-merampok.js`, `rpg-mining.js`, `rpg-monthly.js`, `rpg-mulung.js`, `rpg-my.js`, `rpg-mycoin.js`, `rpg-mysaham.js`, `rpg-nebang.js`, `rpg-nguli.js`, `rpg-ojek.js`, `rpg-open.js`, `rpg-pasar.js`, `rpg-petstore.js`, `rpg-polisi.js`, `rpg-referal.js`, `rpg-repair.js`, `rpg-rob.js`, `rpg-roket.js`, `rpg-role.js`, `rpg-rumah.js`, `rpg-saham.js`, `rpg-sampah.js`, `rpg-selectkil.js`, `rpg-shop.js`, `rpg-slot.js`, `rpg-taxy.js`, `rpg-trade.js`, `rpg-transfer.js`, `rpg-upgrade.js`, `rpg-weekly.js`.

### 🔹 `search/` & `sound/`
Fitur pencarian khusus dan pemutar Audio.
- **File:** `search-bukalapak.js`, `search-cariresep.js`, `search-pinterest.js`, `search-ringtone.js`, `search-tiktok.js`, `search-ytsearch.js`.
- **File:** `sound-play.js`, `sound-play2.js`, `sound-spotify.js`, `sound-spotify2.js`.

### 🔹 `stalking/` & `sticker/`
Stalking sosial media & Pembuat Stiker.
- **File:** `stalking-igstalk.js`, `stalking-igstory.js`, `stalking-tiktokstalk.js`.
- **File:** `sticker-brat.js`, `sticker-bratvideo.js`, `sticker-emojimix.js`, `sticker-fakechat.js`, `sticker-jail.js`, `sticker-smeme.js`, `sticker-sticker.js`, `sticker-telegram.js`, `sticker-toimg.js`, `sticker-tovideo.js`, `sticker-triggered.js`, `sticker-wasted.js`, `sticker-wm.js`.

### 🔹 `store/` & `topup/`
Manajemen Jualan (Store) dan Topup Digiflazz.
- **File:** `store-done.js`, `store-proses.js`, `store.js`.
- **File:** `topup-account.js`, `topup-cekproduk.js`, `topup-deposit.js`, `topup-donasi.js`, `topup-history.js`, `topup-historyall.js`, `topup-listharga.js`, `topup-menu.js`, `topup-myserver.js`, `topup-order.js`, `topup-panel.js`, `topup-panelpower.js`, `topup-pembayaran.js`, `topup-perpanjang.js`, `topup-perpanjangpanel.js`, `topup-topspend.js`.

### 🔹 `tool/`
Alat utilitas (Kalkulator, OCR, PDF Converter, Translate).
- **File:** `tool-base64.js`, `tool-buildhsr.js`, `tool-calc.js`, `tool-cekaxis.js`, `tool-cekresolution.js`, `tool-dehaze.js`, `tool-delete.js`, `tool-docx2pdf.js`, `tool-enable.js`, `tool-getcaption.js`, `tool-getexif.js`, `tool-getpp.js`, `tool-img2pdf.js`, `tool-jadwaltv.js`, `tool-kodepos.js`, `tool-morse.js`, `tool-npm.js`, `tool-ocr.js`, `tool-pdf2docx.js`, `tool-qr2text.js`, `tool-react.js`, `tool-readmore.js`, `tool-readviewonce.js`, `tool-recolor.js`, `tool-rekap.js`, `tool-rekapwin.js`, `tool-reminder.js`, `tool-resize.js`, `tool-stalkch.js`, `tool-stalkwa.js`, `tool-text2pdf.js`, `tool-text2qr.js`, `tool-tourl.js`, `tool-translate.js`, `tool-vn.js`, `tool-weather.js`, `tool-webcheck.js`.
