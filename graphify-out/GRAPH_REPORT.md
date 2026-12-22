# Graph Report - poetips  (2026-12-22)

## Corpus Check
- 97 files · ~170,413 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 2, .example 1, .icns 1)

## Summary
- 1205 nodes · 2367 edges · 58 communities (47 shown, 11 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 23 edges (avg confidence: 0.87)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `b13ffe42`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- with
- item_capture.rs
- App.tsx
- observability.rs
- lib.rs
- ggg_oauth.rs
- client_log.rs
- compilerOptions
- tauri.conf.json
- compilerOptions
- default.json
- CharacterStatsContent.tsx
- Extração de Assets da Árvore de Habilidades (PoE 2)
- capture_poe2_item_from_cursor
- compilerOptions
- parsers.test.mjs
- exilehud
- with
- storage.ts
- key_input
- [0.1.0] - 2026-12-21
- CurrencyExchangeModal.tsx
- dependencies
- SkillTreeModal.tsx
- poe2-extractor/src/main.rs
- poe2-extractor
- itemParser.ts
- with
- package.json
- App.tsx
- scripts
- vite
- currency_exchange.rs
- InGameOverlay.tsx
- index.ts
- devDependencies
- GggAuthState
- i18n.test.mjs
- secure_store.rs
- release.yml
- build_http_client
- tauriMock.ts
- react
- AGENTS.md
- CharacterStatsContent.tsx
- poe.ts
- @semantic-release/changelog@^8.0.0
- sync-version.mjs
- test
- build-tauri
- steps
- env
- release
- on
- @types/react-dom@^19.1.6

## God Nodes (most connected - your core abstractions)
1. `App()` - 40 edges
2. `SkillTreeModal()` - 35 edges
3. `InGameOverlay()` - 31 edges
4. `useBuildStore` - 25 edges
5. `EquipSlot` - 22 edges
6. `SettingsModal()` - 20 edges
7. `react` - 19 edges
8. `hasLocalStorage()` - 19 edges
9. `with` - 18 edges
10. `react-i18next` - 18 edges

## Surprising Connections (you probably didn't know these)
- `Integração no Frontend` --references--> `resolveNodeForClass()`  [INFERRED]
  docs/skilltree-assets.md → src/lib/skillTree.ts
- `Architecture & Directory Layout` --references--> `CharacterBuild`  [INFERRED]
  AGENTS.md → src/types/poe.ts
- `Architecture & Directory Layout` --references--> `EquipSlot`  [INFERRED]
  AGENTS.md → src/types/poe.ts
- `Architecture & Directory Layout` --references--> `ParsedItem`  [INFERRED]
  AGENTS.md → src/types/poe.ts
- `SettingsModalProps` --references--> `CharacterBuild`  [EXTRACTED]
  src/components/SettingsModal.tsx → src/types/poe.ts

## Import Cycles
- 1-file cycle: `src-tauri/src/item_capture.rs -> src-tauri/src/item_capture.rs`

## Communities (58 total, 11 thin omitted)

### Community 0 - "with"
Cohesion: 0.09
Nodes (23): runs-on, steps, runs-on, steps, jobs, audit-js, audit-rust, name (+15 more)

### Community 2 - "App.tsx"
Cohesion: 0.17
Nodes (18): lucide-react, react-i18next, CatalogModal, CharacterSheetModal, SavedSetsModal, CatalogModal(), CatalogModalProps, CharacterSheetModalProps (+10 more)

### Community 3 - "observability.rs"
Cohesion: 0.06
Nodes (56): APP_LOCALE_REF, buffer_mutex(), clear_buffer(), current_locale(), drain_buffer(), EVENT_BUFFER, flush_events_async(), FLUSH_INTERVAL_SECS (+48 more)

### Community 4 - "lib.rs"
Cohesion: 0.07
Nodes (32): attach_builds_browser_menu(), builds_browser_cache_path(), BUILDS_BROWSER_DEFAULT_URL, BUILDS_BROWSER_LABEL, is_allowed_builds_browser_url(), is_valid_mobalytics_url(), load_last_builds_url(), open_builds_browser() (+24 more)

### Community 5 - "ggg_oauth.rs"
Cohesion: 0.10
Nodes (18): extract_query_param(), GGG_API_BASE, GGG_AUTHORIZE_URL, GGG_TOKEN_URL, OAUTH_TIMEOUT_SECS, OAuthSessionInfo, OAuthTokenApiResponse, percent_decode() (+10 more)

### Community 6 - "client_log.rs"
Cohesion: 0.07
Nodes (23): ENV_KEYS, load_dev_env(), main(), ClientLogState, ClientLogStatus, extract_zone_from_log_line(), find_default_client_log(), get_client_log_status() (+15 more)

### Community 7 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+10 more)

### Community 8 - "tauri.conf.json"
Cohesion: 0.08
Nodes (23): app, macOSPrivateApi, security, windows, build, beforeBuildCommand, beforeDevCommand, devUrl (+15 more)

### Community 9 - "compilerOptions"
Cohesion: 0.25
Nodes (7): compilerOptions, allowSyntheticDefaultImports, composite, module, moduleResolution, skipLibCheck, include

### Community 10 - "default.json"
Cohesion: 0.33
Nodes (5): description, identifier, permissions, $schema, windows

### Community 11 - "CharacterStatsContent.tsx"
Cohesion: 0.12
Nodes (33): formatDiff(), SkillsTab(), useItemIconsMap(), buildNameCandidates(), byIdCache, formatGemTags(), GemAttributeTone, GemCatalog (+25 more)

### Community 12 - "Extração de Assets da Árvore de Habilidades (PoE 2)"
Cohesion: 0.08
Nodes (21): Extract PoE 2 Skill Tree Assets, Steps, 1. Compilar o extrator (se ainda não estiver compilado), 2. Extrair e atualizar os assets, Arquivos Gerados, Arquivos Gerados, Como Re-executar (ex.: após um patch do PoE 2), Como Re-executar (`extract-items`) (+13 more)

### Community 14 - "capture_poe2_item_from_cursor"
Cohesion: 0.25
Nodes (8): capture_poe2_item_from_cursor(), enum_poe2_window_proc(), find_poe2_window(), get_process_name_for_hwnd(), is_own_process_hwnd(), is_poe2_hwnd(), read_clipboard_text(), write_clipboard_text()

### Community 16 - "compilerOptions"
Cohesion: 0.17
Nodes (11): compilerOptions, esModuleInterop, ignoreDeprecations, module, moduleResolution, outDir, rootDir, skipLibCheck (+3 more)

### Community 19 - "with"
Cohesion: 0.13
Nodes (15): with, args, cache, components, fetch-depth, node-version, persist-credentials, prerelease (+7 more)

### Community 20 - "storage.ts"
Cohesion: 0.08
Nodes (54): LocalPobBuildInfo, SettingsModal(), handleLogin(), handleLogout(), handleRefreshCharacters(), handleSelectCharacter(), SettingsModalProps, useTauriEvents() (+46 more)

### Community 22 - "[0.1.0] - 2026-12-21"
Cohesion: 0.50
Nodes (3): [0.1.0] - 2026-12-21, Adicionado, Changelog

### Community 23 - "CurrencyExchangeModal.tsx"
Cohesion: 0.09
Nodes (41): CurrencyExchangeModal(), loadMarkets(), CurrencyExchangeModalProps, CurrencyRefreshButton(), CurrencyRefreshButtonProps, FilterMode, formatCooldownLabel(), loadCachedExchange() (+33 more)

### Community 24 - "dependencies"
Cohesion: 0.09
Nodes (23): dependencies, @fontsource/inter@^5.3.2, @fontsource/jetbrains-mono@^5.3.1, i18next@^27.2.16, lucide-react@^1.94.0, react@^19.1.0, react-dom@^19.1.0, react-i18next@^18.0.4 (+15 more)

### Community 25 - "SkillTreeModal.tsx"
Cohesion: 0.05
Nodes (83): ATTR_COLORS, ATTR_SHORT, AttrPickerState, Camera, drawSkillTreeCanvas(), DrawSkillTreeParams, getBackgroundCanvas(), getNodeRadius() (+75 more)

### Community 26 - "poe2-extractor/src/main.rs"
Cohesion: 0.10
Nodes (16): build_paths(), BundledFile, BundleInfo, clean_poe_markup(), DatTable, DatTable<'a>, filepath_hash(), main() (+8 more)

### Community 28 - "itemParser.ts"
Cohesion: 0.23
Nodes (13): CapturedItemResolution, getAmbiguousSlotsForItem(), isMetadataLine(), mapItemClassToSlot(), parseNumber(), parsePoe2Item(), parseRange(), resolveCapturedItem() (+5 more)

### Community 29 - "with"
Cohesion: 0.07
Nodes (32): concurrency, cancel-in-progress, group, jobs, tauri-e2e, web-e2e, name, on (+24 more)

### Community 30 - "package.json"
Cohesion: 0.12
Nodes (16): @semantic-release/exec@^8.0.1, @semantic-release/git@^12.0.0, @types/react@^19.1.8, typescript@~6.0.3, @wdio/local-runner@^10.2.0, @wdio/spec-reporter@^10.2.0, name, private (+8 more)

### Community 31 - "App.tsx"
Cohesion: 0.14
Nodes (12): App(), handleConfirmSaveSet(), handleImportPob(), handleOpenBuildsBrowser(), handleParseManualItem(), handleReadClipboard(), importRawItemText(), CurrencyExchangeModal (+4 more)

### Community 32 - "scripts"
Cohesion: 0.22
Nodes (9): scripts, build, dev, lint, preview, tauri, test, test:e2e (+1 more)

### Community 33 - "vite"
Cohesion: 0.25
Nodes (6): @sentry/vite-plugin@^11.29.0, vite@^8.0.16, @vitejs/plugin-react@^6.0.2, @sentry/vite-plugin, vite, @vitejs/plugin-react

### Community 34 - "currency_exchange.rs"
Cohesion: 0.14
Nodes (18): ApiCurrencyExchangeResponse, CACHED_TRADE_STATS, CurrencyExchangeResult, CurrencyMarket, FETCH_COOLDOWN_SECS, fetch_currency_exchange(), fetch_hour(), fetch_poe2_trade_stats() (+10 more)

### Community 36 - "InGameOverlay.tsx"
Cohesion: 0.07
Nodes (25): EquipmentPaperdoll(), PAPERDOLL_SLOTS, SLOT_AREA_CLASS, SlotSilhouette(), formatClock(), formatDate(), getDefaultPositions(), getDefaultSizes() (+17 more)

### Community 37 - "index.ts"
Cohesion: 0.07
Nodes (33): @tauri-apps/api, ErrorBoundaryInner, formatKeyboardEvent(), SettingsOverlayTab(), SettingsOverlayTabProps, applyDocumentLocale(), detectInitialLocale(), i18next (+25 more)

### Community 38 - "devDependencies"
Cohesion: 0.10
Nodes (21): devDependencies, eslint@^10.17.0, @eslint/js@^10.0.1, eslint-plugin-react-hooks@^7.1.1, linkedom@^0.18.15, semantic-release@^26.0.3, @tauri-apps/cli@^2, @types/pako@^3.0.0 (+13 more)

### Community 39 - "GggAuthState"
Cohesion: 0.33
Nodes (8): fetch_ggg_character_detail(), fetch_ggg_characters(), get_ggg_auth_status(), get_stored_token(), GggAuthState, GggAuthStatus, logout_ggg(), validate_client_id()

### Community 41 - "secure_store.rs"
Cohesion: 0.31
Nodes (6): ACCOUNT_NAME, delete_ggg_token(), entry(), load_ggg_token(), save_ggg_token(), SERVICE_NAME

### Community 42 - "release.yml"
Cohesion: 0.18
Nodes (10): permissions, concurrency, cancel-in-progress, group, name, permissions, contents, issues (+2 more)

### Community 43 - "build_http_client"
Cohesion: 0.33
Nodes (4): fetch_poe2_static_items(), StaticItemIcon, build_http_client(), SHARED_HTTP_CLIENT

### Community 44 - "tauriMock.ts"
Cohesion: 0.27
Nodes (7): encodePob2XmlToCode(), installTauriMock(), TauriMockOptions, pako@^3.0.3, @playwright/test@^1.66.1, pako, @playwright/test

### Community 45 - "react"
Cohesion: 0.18
Nodes (5): react, ErrorBoundary, ErrorBoundaryState, useWindowControls(), UseWindowControlsOptions

### Community 46 - "AGENTS.md"
Cohesion: 0.40
Nodes (3): Code & Workflow Conventions, Common Commands, Project Overview

### Community 47 - "CharacterStatsContent.tsx"
Cohesion: 0.20
Nodes (14): Architecture & Directory Layout, CharacterSheetModal(), CharacterStatsContent(), renderStatDelta(), CharacterStatsContentProps, CharacterStatsTab, ClassCrestSvg(), formatDiff() (+6 more)

### Community 48 - "poe.ts"
Cohesion: 0.22
Nodes (12): handleLoadLocalPob(), decodeBase64UrlToUint8Array(), extractSkillGroups(), inflateWithLimit(), parsePob2Code(), parsePob2Xml(), parsePobGem(), POB_SLOT_MAP (+4 more)

### Community 50 - "sync-version.mjs"
Cohesion: 0.10
Nodes (13): appBinary, config, __dirname, projectRoot, cargoLockPath, cargoToml, cargoTomlPath, pkg (+5 more)

### Community 51 - "test"
Cohesion: 0.22
Nodes (10): strategy, args, platform, rust-ci, include, platform, runs-on, strategy (+2 more)

### Community 52 - "build-tauri"
Cohesion: 0.29
Nodes (7): if, needs, runs-on, runs-on, jobs, build-tauri, frontend-ci

### Community 53 - "steps"
Cohesion: 0.29
Nodes (12): steps, steps, steps, steps, continue-on-error, id, if, name (+4 more)

### Community 54 - "env"
Cohesion: 0.25
Nodes (8): GITHUB_TOKEN, POETIPS_SENTRY_DSN, POETIPS_SUPABASE_ANON_KEY, POETIPS_SUPABASE_URL, SENTRY_AUTH_TOKEN, VITE_SENTRY_DSN, VITE_SENTRY_RELEASE, env

### Community 55 - "release"
Cohesion: 0.29
Nodes (7): release, released, version, if, needs, outputs, runs-on

### Community 56 - "on"
Cohesion: 0.29
Nodes (7): on, pull_request, push, workflow_dispatch, branches, branches, tags

## Knowledge Gaps
- **2 isolated node(s):** `poe2-extractor`, `exilehud`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 481 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **11 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react-i18next` connect `App.tsx` to `CharacterStatsContent.tsx`, `storage.ts`, `CurrencyExchangeModal.tsx`, `dependencies`, `SkillTreeModal.tsx`, `package.json`, `InGameOverlay.tsx`, `index.ts`, `react`, `CharacterStatsContent.tsx`?**
  _High betweenness centrality (0.079) - this node is a cross-community bridge._
- **What connects `poe2-extractor`, `exilehud` to the rest of the system?**
  _2 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `with` be split into smaller, more focused modules?**
  _Cohesion score 0.09057971014492754 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `App.tsx`, `CharacterStatsContent.tsx`, `storage.ts`, `CurrencyExchangeModal.tsx`, `dependencies`, `SkillTreeModal.tsx`, `package.json`, `InGameOverlay.tsx`, `index.ts`, `CharacterStatsContent.tsx`?**
  _High betweenness centrality (0.077) - this node is a cross-community bridge._
- **Should `item_capture.rs` be split into smaller, more focused modules?**
  _Cohesion score 0.04 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `App.tsx` to `CharacterStatsContent.tsx`, `storage.ts`, `CurrencyExchangeModal.tsx`, `dependencies`, `SkillTreeModal.tsx`, `package.json`, `InGameOverlay.tsx`, `index.ts`, `react`, `CharacterStatsContent.tsx`?**
  _High betweenness centrality (0.076) - this node is a cross-community bridge._
- **Should `observability.rs` be split into smaller, more focused modules?**
  _Cohesion score 0.059076682316118935 - nodes in this community are weakly interconnected._