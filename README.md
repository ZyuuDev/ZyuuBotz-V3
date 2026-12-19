# ZyuuBotz — WhatsApp Multi-purpose Bot

A feature-rich, plugin-driven WhatsApp bot maintained by `ZyuuDev` with many utilities, games, media tools, and integrations.

**Quick summary**: this repository runs a WhatsApp bot based on Baileys, with a plugin system under `plugins/`, session persistence under `sessions/`, and various helper modules in `lib/`.

## Features

- Plugin-driven command structure (see `plugins/`)
- Support for media, stickers, games, utilities, and integrations (OpenAI, payment, OCR, etc.)
- Session persistence (`sessions/`) so the bot reconnects without re-qrcode
- Configurable via `config.js` (example in `config.js.example`)

## Requirements

- Node.js (18+ recommended)
- npm or yarn
- Optional: Python (for some helper scripts), `ffmpeg`, and system libraries for `sharp`/`puppeteer` when using media features

## Installation

1. Clone the repo and enter the project folder.

2. Install dependencies:

```bash
npm install
```

3. Copy the example config and edit settings (API keys, owner number, prefixes, etc.):

```bash
cp config.js.example config.js
# then open config.js and set values
```

On Windows PowerShell use:

```powershell
Copy-Item config.js.example config.js
# edit config.js with your editor
```

4. (Optional) If you use a database, update `database.json` or configure MongoDB in `lib/mongoDB.js`.

## Running

- Development (hot-run / testing):

```bash
npm run dev
```

- Production / start:

```bash
npm start
```

The main entry is `index.js` (see `package.json` `main` and `scripts`). If the bot requires a QR scan, check the terminal output for the QR code or the generated session files in `sessions/`.

## Menjalankan ZyuuBotz SaaS

Arsitektur SaaS terdiri dari tiga folder terpisah:

- `ZyuuBotz/control-plane`: backend akun pelanggan, supervisor proses worker, pairing QR/kode, SSE, dan log (hanya memakai modul bawaan Node.js 22+).
- `script-zyuubotz/script`: source bot berbasis Elaina pada branch `saas` dengan worker di `saas-worker.js` dan `lib/saas-runtime.js`.
- `zyuubotz-landing-page`: landing page dan dashboard pelanggan berbasis Vite + React.

### Menjalankan Secara Lokal

1. Di `script-zyuubotz/script`, gunakan Node.js `>= 22.12`, jalankan `npm ci`, lalu salin `config.js.example` ke `config.js` dan isi konfigurasi lokal.
2. Di `ZyuuBotz`, salin `.env.example` ke `.env` lalu jalankan `npm run saas`. Default bind adalah `127.0.0.1:4000`.
3. Di `zyuubotz-landing-page`, jalankan `npm ci` lalu `npm run dev`. Buka `http://127.0.0.1:3000`, daftar akun, klik **Nyalakan Bot**, lalu tautkan WhatsApp lewat kode pairing atau scan QR.

### Deploy Produksi di VPS (Ubuntu/Debian)

1. **Akun sistem & izin data privat**

   Jalankan control plane menggunakan akun Linux non-root khusus (misalnya `zyuubotz`). Simpan metadata akun/tenant di `CONTROL_PLANE_DATA_DIR` dan sesi/database per pelanggan di `CONTROL_PLANE_TENANTS_DIR` di luar folder repo dengan izin ketat:

   ```bash
   sudo useradd --system --create-home --shell /usr/sbin/nologin zyuubotz
   sudo mkdir -p /var/lib/zyuubotz/control-plane /var/lib/zyuubotz/tenants
   sudo chown -R zyuubotz:zyuubotz /var/lib/zyuubotz
   sudo chmod 700 /var/lib/zyuubotz /var/lib/zyuubotz/control-plane /var/lib/zyuubotz/tenants
   ```

   Perlakukan `.env`, `config.js`, `.admin_key`, `users.json`, `sessions.json`, `tenants.json`, serta seluruh isi direktori tenant (`sessions/`, `database.json`) sebagai data privat dan jangan pernah di-commit ke Git.

2. **Konfigurasi `.env` control plane di VPS**

   ```dotenv
   CONTROL_PLANE_HOST=127.0.0.1
   CONTROL_PLANE_PORT=4000
   CONTROL_PLANE_ADMIN_KEY=<isi-token-acak-minimal-32-byte-hex>
   CONTROL_PLANE_DATA_DIR=/var/lib/zyuubotz/control-plane
   CONTROL_PLANE_TENANTS_DIR=/var/lib/zyuubotz/tenants
   SAAS_BOT_ROOT=/opt/zyuubotz/script-zyuubotz/script
   ALLOWED_ORIGINS=https://bot.domainanda.com
   TRUST_PROXY=true
   AUTO_RECONCILE=true
   WORKER_MAX_OLD_SPACE_MB=384
   MAX_ACTIVE_WORKERS=20
   MAX_TENANTS_PER_USER=3
   WORKER_MAX_CRASHES=5
   WORKER_CRASH_WINDOW_MS=60000
   WORKER_SHUTDOWN_GRACE_MS=5000
   ```

   - `AUTO_RECONCILE=true`: saat control plane berhenti dengan `SIGTERM` (`systemctl restart` / reboot VPS), `desiredState=RUNNING` tetap dipertahankan sehingga semua bot pelanggan yang sebelumnya aktif akan hidup kembali otomatis tanpa perlu scan ulang.
   - `WORKER_MAX_OLD_SPACE_MB` dan `MAX_ACTIVE_WORKERS`: membatasi heap V8 per worker (`--max-old-space-size`) dan jumlah worker aktif agar satu pelanggan tidak menghabiskan RAM VPS. Setiap worker juga memakai `TMPDIR` terpisah di folder tenant masing-masing serta `ENABLE_HOST_EXEC=false`.
   - `TRUST_PROXY=true`: aktifkan hanya jika control plane berada di belakang reverse proxy lokal (Nginx/Caddy) agar rate-limiting login memakai IP pelanggan dari `X-Forwarded-For`, bukan `127.0.0.1`.

3. **Service `systemd` (`/etc/systemd/system/zyuubotz-saas.service`)**

   ```ini
   [Unit]
   Description=ZyuuBotz SaaS Control Plane
   After=network-online.target
   Wants=network-online.target

   [Service]
   Type=simple
   User=zyuubotz
   Group=zyuubotz
   WorkingDirectory=/opt/zyuubotz/ZyuuBotz
   ExecStart=/usr/bin/node --env-file-if-exists=.env control-plane/index.js
   Restart=always
   RestartSec=5
   NoNewPrivileges=true
   PrivateTmp=true
   ProtectSystem=strict
   ReadWritePaths=/var/lib/zyuubotz
   MemoryMax=4G
   TasksMax=512

   [Install]
   WantedBy=multi-user.target
   ```

   Aktifkan service:

   ```bash
   sudo systemctl daemon-reload
   sudo systemctl enable --now zyuubotz-saas
   sudo journalctl -u zyuubotz-saas -f
   ```

4. **Build produksi dashboard pelanggan**

   Untuk akses `/api` melalui domain HTTPS yang sama, pastikan `VITE_API_BASE_URL` dikosongkan saat build (jangan biarkan `.env` lokal berisi `http://127.0.0.1:4000` ikut terbawa ke bundle):

   ```bash
   cd /opt/zyuubotz/zyuubotz-landing-page
   npm ci
   VITE_API_BASE_URL="" npm run build
   ```

   Salin isi folder `dist/` ke web root Nginx (mis. `/var/www/zyuubotz/`). Jika memakai domain API terpisah, isi `VITE_API_BASE_URL=https://api.domainanda.com` saat build dan daftarkan origin dashboard di `ALLOWED_ORIGINS`.

5. **Reverse proxy Nginx + HTTPS (Certbot) dan dukungan SSE**

   ```nginx
   server {
     listen 443 ssl http2;
     server_name bot.domainanda.com;

     ssl_certificate /etc/letsencrypt/live/bot.domainanda.com/fullchain.pem;
     ssl_certificate_key /etc/letsencrypt/live/bot.domainanda.com/privkey.pem;

     root /var/www/zyuubotz;
     index index.html;

     location /api/ {
       proxy_pass http://127.0.0.1:4000;
       proxy_http_version 1.1;
       proxy_set_header Host $host;
       proxy_set_header X-Real-IP $remote_addr;
       proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
       proxy_set_header X-Forwarded-Proto $scheme;
       proxy_set_header Connection "";
       proxy_buffering off;
       proxy_cache off;
       proxy_read_timeout 3600s;
     }

     location / {
       try_files $uri $uri/ /index.html;
     }
   }
   ```

   `proxy_buffering off` dan `proxy_read_timeout 3600s` penting agar SSE real-time (`/api/customer/tenants/:id/pairing/stream`) untuk QR dan kode pairing tidak terpotong oleh Nginx.

6. **Backup sesi & database persisten**

   Cadangkan `/var/lib/zyuubotz/control-plane` dan `/var/lib/zyuubotz/tenants` secara berkala ke penyimpanan terenkripsi. Saat pelanggan melakukan **Login Ulang**, sesi lama otomatis di-backup ke `sessions.backup-<timestamp>` sebelum sesi baru dibuat.

### Sinkronisasi dengan Elaina

Hentikan service control plane sebelum memperbarui bot (`sudo systemctl stop zyuubotz-saas`). Di `script-zyuubotz/script`, gunakan branch `saas` dengan remote `upstream`:

```bash
cd /opt/zyuubotz/script-zyuubotz/script
git fetch upstream
git merge upstream/main
npm ci
npm test
```

Selesaikan konflik bila ada di branch `saas` sambil mempertahankan `saas-worker.js`, `lib/saas-runtime.js`, dan penyesuaian ZyuuBotz. Pastikan `config.js` dan `.env` tetap lokal, lalu jalankan kembali `sudo systemctl start zyuubotz-saas`.

## Configuration

- `config.js` — primary runtime configuration (owner id, API keys, prefixes, feature toggles).
- `config.js.example` — example config to copy from.
- `database.json` — lightweight local DB config (used by some modules).

## Project structure (high level)

- `index.js` — main entry
- `main.js`, `handler.js` — bot core and message handling
- `lib/` — helper modules and adapters
- `plugins/` — command modules organized in subfolders (fun, game, maker, downloader, etc.)
- `sessions/` — session files and credentials
- `media/`, `src/` — assets and supporting resources

## Adding/Removing Plugins

Drop plugin files into the appropriate subfolder under `plugins/`. Each plugin follows the project's plugin conventions (see existing examples for naming and exports).

## Development

- Use `npm run dev` to start the bot with development flags.
- Linting and formatting are not enforced here; follow existing code style (ES modules, modern JS).

## Troubleshooting

- If you see module build errors for `sharp`/`puppeteer`, ensure system dependencies are installed and try reinstalling node modules.
- If sessions fail to load, delete stale files in `sessions/` and re-authenticate via QR code.

## Contributing

Pull requests welcome. Please:

- Open an issue first for larger changes
- Keep commits atomic and focused
- Follow existing code style and test locally

## Credits

Maintained by ZyuuDev — this repository contains many community-contributed integrations and plugins.
