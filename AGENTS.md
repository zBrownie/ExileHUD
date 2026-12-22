# AGENTS.md

This file provides guidance for AI coding agents working in the **ExileHUD** repository.

## Project Overview

**ExileHUD** is a lightweight desktop overlay for **Path of Exile 2** built with **Tauri v2**, **React 19**, **TypeScript**, **Vite**, and a **Rust** backend (targeting Windows). It supports clipboard item parsing (`Ctrl+C`) and stat-diff simulation, Path of Building 2 (`PoB2`) Base64/zlib and local `.xml` import, GGG OAuth2 (PKCE) character sync, `Client.txt` zone watching, currency exchange lookup, and an interactive passive skill tree modal.

## Common Commands

Use `pnpm` for Node/frontend tasks and `cargo` for Rust tasks:

```powershell
# Install dependencies
pnpm install

# Run Tauri app in development (starts Vite on http://localhost:1420 + Rust backend)
pnpm tauri dev

# Frontend-only dev server / production build / lint
pnpm dev
pnpm build
pnpm lint

# Frontend unit tests (compiles tsconfig.test.json to .test-dist/ and runs node --test)
pnpm test

# End-to-end tests (Playwright web / WebdriverIO Tauri)
pnpm test:e2e
pnpm test:e2e:tauri

# Rust backend tests
cd src-tauri; cargo test

# Release build (NSIS / MSI installers)
pnpm tauri build
```

## Architecture & Directory Layout

- `src/` — React + TypeScript frontend:
  - `App.tsx`, `main.tsx`, `App.css`, `styles/` — Root application state, Tauri event listeners, layout, and modular CSS (`base.css`, `overlay.css`, `modals.css`, `character-sheet.css`, `skill-tree.css`).
  - `stores/` — Zustand state stores (`useAppStore.ts`, `useBuildStore.ts`).
  - `hooks/` — Custom React hooks (`useTauriEvents.ts`, `useWindowControls.ts`).
  - `types/poe.ts` — Core TypeScript interfaces (`CharacterBuild`, `ParsedItem`, `EquipSlot`, etc.).
  - `lib/` — Pure TypeScript domain logic (included modules compiled by `tsconfig.test.json` for `pnpm test`):
    - Parsing & calculations: `itemParser.ts`, `pobParser.ts`, `statCalculator.ts`, `skillDamageCalculator.ts`, `weaponUtils.ts`, `poe2Mods.ts`
    - Game data & APIs: `skillTree.ts`, `itemCatalog.ts`, `gemCatalog.ts`, `itemIcons.ts`, `itemSets.ts`, `currencyExchange.ts`, `gggApi.ts`
    - Persistence & telemetry: `buildStorage.ts`, `storage.ts`, `observability.ts`, `sampleData.ts`
  - `components/` — UI modals, character sheet, and overlay views (`InGameOverlay.tsx`, `ItemDetails.tsx`, `EquipmentPaperdoll.tsx`, `CharacterSheetModal.tsx`, `CharacterStatsContent.tsx`, `ModAdder.tsx`, `SettingsModal.tsx`, `SkillTreeModal.tsx`, `CurrencyExchangeModal.tsx`, `CatalogModal.tsx`, `SavedSetsModal.tsx`, `ErrorBoundary.tsx`, `AppLogo.tsx`, `ItemIcon.tsx`), plus subdirectories `character/` (`SkillsTab.tsx`), `settings/` (`SettingsOverlayTab.tsx`), and `skillTree/` (`skillTreeCanvas.ts`).
  - `i18n/` — `i18next` / `react-i18next` setup with `locales/en-US.ts` and `locales/pt-BR.ts`.
- `src-tauri/` — Tauri v2 Rust backend (`tauri_app_lib`, Rust edition 2024):
  - `src/lib.rs` — App setup, system tray, global shortcuts, window mode switching, and `tauri::generate_handler!` command registry.
  - `src/builds_browser.rs` — Embedded builds browser window management.
  - `src/item_capture.rs` — Windows clipboard/window inspection (`windows-sys`) for capturing PoE 2 items under the cursor.
  - `src/client_log.rs` — Watches PoE 2 `Client.txt` for zone change events.
  - `src/ggg_oauth.rs` & `src/secure_store.rs` — GGG OAuth2 PKCE flow, API calls, and Windows Credential Manager token storage (`keyring`).
  - `src/pob_local.rs` — Discovers and reads local Path of Building `.xml` files.
  - `src/currency_exchange.rs` — Fetches currency exchange and static PoE 2 item data.
  - `src/analytics.rs` & `src/observability.rs` — Anonymous Supabase analytics and Sentry crash/error reporting.
  - `tauri.conf.json` — Window configuration, CSP (`default-src 'self'`, `img-src 'self' data: https://web.poecdn.com`, Sentry ingest `connect-src`), and Windows bundle settings.
- `tests/` — Node built-in test runner (`tests/parsers.test.mjs`, `tests/i18n.test.mjs`, `tests/buildStorage.test.mjs`).
- `e2e/` — End-to-end test suites (`e2e/web/` with Playwright and `e2e/tauri/` with WebdriverIO).
- `public/` — Static assets including `data/poe2-skilltree.json`, `assets/skilltree/`, and `assets/items/`.
- `scripts/` — `poe2-extractor/` (standalone Rust CLI for extracting PoE 2 skill tree and item assets from local `Bundles2` files, documented in `docs/skilltree-assets.md` and `.agents/skills/extract-poe2-skilltree/SKILL.md`) and `sync-version.mjs` (version sync for releases).
- `docs/` — Project documentation and schemas (`skilltree-assets.md`, `supabase-analytics.sql`).

## Code & Workflow Conventions

1. **Knowledge Graph (`graphify-out/`)**:
   - Check `graphify-out/` (`graphify` CLI/MCP) before broad raw file searches when exploring architecture, callers, or cross-file relationships.
   - After modifying code files, run `graphify update .` to keep the AST graph up to date.
2. **Internationalization (`i18n`)**:
   - Every user-facing string must be added to both `src/i18n/locales/en-US.ts` and `src/i18n/locales/pt-BR.ts`. `tests/i18n.test.mjs` verifies key parity between locales.
3. **TypeScript & Testing**:
   - `tsconfig.json` and `tsconfig.test.json` enforce `"strict": true`.
   - When adding new pure modules in `src/lib/` that are covered by `tests/`, ensure they are included in `tsconfig.test.json` so `pnpm test` compiles them into `.test-dist/`.
4. **Tauri & Security Boundaries**:
   - Keep OAuth tokens and sensitive credentials in the Rust backend (`ggg_oauth.rs` / `secure_store.rs`), never persisted in frontend `localStorage`.
   - Respect the Content Security Policy in `src-tauri/tauri.conf.json`; external network requests should go through Rust backend commands (`reqwest`) rather than browser `fetch` when restricted by CSP/CORS.
5. **Verification**:
   - Before finishing changes, run `pnpm lint`, `pnpm test`, `pnpm build`, and (when Rust code changed) `cargo test` in `src-tauri/`.
