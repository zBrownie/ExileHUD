<div align="center">
  <img src="public/logo.svg" alt="ExileHUD Logo" width="84" height="84" />

  <h1>ExileHUD</h1>

  <p>
    <strong>A lightweight desktop overlay for Path of Exile 2</strong><br />
    Compare items in-game, simulate stat deltas, inspect your passive skill tree, and sync Path of Building 2 builds.
  </p>

  <p>
    <strong>English</strong> · <a href="README.pt-BR.md">Português (BR)</a>
  </p>

  <p>
    <a href="https://github.com/zBrownie/ExileHUD/releases"><img src="https://img.shields.io/github/v/release/zBrownie/ExileHUD?style=flat-square&color=d4a843" alt="Release" /></a>
    <a href="https://github.com/zBrownie/ExileHUD/actions/workflows/release.yml"><img src="https://img.shields.io/github/actions/workflow/status/zBrownie/ExileHUD/release.yml?branch=main&style=flat-square&label=CI" alt="CI Status" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-green.svg?style=flat-square" alt="License: MIT" /></a>
    <img src="https://img.shields.io/badge/Tauri-v2-24C8D8?style=flat-square&logo=tauri&logoColor=white" alt="Tauri v2" />
    <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 19" />
    <img src="https://img.shields.io/badge/TypeScript-6-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Rust-2024-000000?style=flat-square&logo=rust&logoColor=white" alt="Rust" />
  </p>
</div>

---

## Features

- **In-Game Item Capture (`Ctrl+C`) & Stat Diffs:** Parse items copied from Path of Exile 2 or the trade site and simulate exact stat/DPS gains and losses per equipment slot.
- **Path of Building 2 Import:** Decode Base64/zlib PoB2 export codes or load local `.xml` build files directly from your machine.
- **Interactive Passive Skill Tree:** Browse, search, and plan passives with shortest-path allocation, attribute node selection (`STR`/`DEX`/`INT`), and ascendancy overrides.
- **Character Sheet & Saved Sets:** Inspect paperdoll equipment, skill gem damage calculations, custom mod crafting/testing, and save/compare full gear sets.
- **Currency Exchange Lookup:** Check live currency exchange ratios and item references without leaving the overlay.
- **GGG OAuth2 (PKCE) Sync:** Authenticate safely via browser; tokens are stored exclusively in the Rust backend via the OS credential manager (`keyring`), never in frontend storage.
- **`Client.txt` Auto-Sync:** Watch the PoE 2 log file for zone changes to keep your active character synced automatically.
- **Overlay & System Tray:** Configurable global hotkey (`Alt+P` by default), in-game compact mode, light/dark themes, opacity control, and `en-US` / `pt-BR` localization.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Desktop Shell & Backend** | [Tauri v2](https://v2.tauri.app/), Rust (Edition 2024), `reqwest`, `keyring`, `windows-sys` |
| **Frontend** | [React 19](https://react.dev/), TypeScript (strict), [Vite](https://vite.dev/), [Zustand](https://zustand-demo.pmnd.rs/), [i18next](https://www.i18next.com/), `lucide-react` |
| **Testing & QA** | Node.js built-in test runner (`node --test`), `cargo test`, [Playwright](https://playwright.dev/), WebdriverIO |
| **CI/CD & Releases** | GitHub Actions (`windows-latest`, `ubuntu-22.04`, `macos-latest`), Semantic Release |

---

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (LTS) & [pnpm](https://pnpm.io/) (`pnpm@10`)
- [Rust](https://www.rust-lang.org/tools/install) (stable toolchain)
- **Windows:** Visual Studio Build Tools (*Desktop development with C++*)
- **Linux (Ubuntu/Debian):** `libwebkit2gtk-4.1-dev libappindicator3-dev librsvg2-dev patchelf libssl-dev`

### Installation & Development

```powershell
# Clone the repository
git clone https://github.com/zBrownie/ExileHUD.git
cd ExileHUD

# Install frontend dependencies
pnpm install

# Start the Tauri app in development mode (Vite + Rust backend)
pnpm tauri dev
```

### Production Build

```powershell
pnpm tauri build
```

---

## Scripts & Testing

| Command | Description |
| --- | --- |
| `pnpm dev` | Start the Vite frontend dev server (`http://localhost:1420`) |
| `pnpm build` | Type-check (`tsc`) and build the frontend bundle |
| `pnpm lint` | Run ESLint across `src/` |
| `pnpm test` | Compile test modules and run unit tests (`tests/*.test.mjs`) |
| `pnpm test:e2e` | Run Playwright web E2E tests |
| `pnpm test:e2e:tauri` | Run native Tauri E2E tests via WebdriverIO |
| `cargo test` | Run Rust backend tests (inside `src-tauri/`) |

---

## Project Structure

```text
├── src/                  # React + TypeScript frontend
│   ├── components/       # Overlay views, modals, skill tree canvas, character sheet
│   ├── hooks/            # Tauri event & window control hooks
│   ├── i18n/             # Localization (en-US & pt-BR)
│   ├── lib/              # Item/PoB2 parsers, stat & DPS calculators, skill tree logic
│   ├── stores/           # Zustand state stores
│   └── styles/           # Modular CSS stylesheets
├── src-tauri/            # Tauri v2 Rust backend
│   └── src/              # OAuth2 PKCE, keyring store, Client.txt watcher, item capture
├── public/               # Static PoE 2 data (skill tree, gems) & extracted assets
├── scripts/              # PoE 2 asset extractor CLI & version sync script
├── tests/                # Unit tests (parsers, stats, storage, i18n parity)
├── e2e/                  # Web (Playwright) & native Tauri (WebdriverIO) E2E tests
└── docs/                 # Asset extraction & analytics setup docs
```

---

## Documentation & Links

- [Asset Extraction Guide](docs/skilltree-assets.md) — How to extract and update PoE 2 passive skill tree icons and item images from local `Bundles2` files.
- [Changelog](CHANGELOG.md) — Release history and notable changes.

---

## Contributing

Contributions, bug reports, and feature suggestions are welcome!

1. Fork the repository and create a branch from `main`.
2. Ensure all user-facing strings are added to both `src/i18n/locales/en-US.ts` and `src/i18n/locales/pt-BR.ts`.
3. Run `pnpm test`, `pnpm build`, and `cargo test` (in `src-tauri/`) before opening a Pull Request.

---

## License

This project's source code is licensed under the [MIT License](LICENSE).  
Path of Exile 2 game assets and data files in `public/assets/` and `public/data/` are the property of Grinding Gear Games.

---

<p align="center">
  <sub>ExileHUD is a community-made tool and is not affiliated with or endorsed by Grinding Gear Games.</sub>
</p>
