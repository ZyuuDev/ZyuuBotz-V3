# Elaina — WhatsApp Multi-purpose Bot

A feature-rich, plugin-driven WhatsApp bot (fork of `ryhar-bot`) with many utilities, games, media tools, and integrations.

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

## License

This project is licensed under GPL-3.0-or-later (see `package.json`).

## Credits

Originally maintained by RyHar — this repository contains many community-contributed integrations and plugins.

---

If you'd like, I can also:

- add a `CONTRIBUTING.md` and CODE_OF_CONDUCT
- generate a short `config.example.md` documenting `config.js` fields
- update `package.json` scripts (for lint/test)

Tell me which extras you'd like and I'll add them.
