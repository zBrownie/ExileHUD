# Graph Report - poetips  (2026-12-22)

## Corpus Check
- 102 files · ~165,801 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 3, .example 1, .icns 1)

## Summary
- 1294 nodes · 2523 edges · 60 communities (49 shown, 11 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 24 edges (avg confidence: 0.87)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `dbdfab8a`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- with
- item_capture.rs
- check-ci
- observability.rs
- lib.rs
- ggg_oauth.rs
- client_log.rs
- compilerOptions
- tauri.conf.json
- compilerOptions
- default.json
- statCalculator.ts
- README.md
- capture_poe2_item_from_cursor
- compilerOptions
- parsers.test.mjs
- exilehud
- with
- poe.ts
- key_input
- poe.ts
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
- poe2Balance.test.mjs
- InGameOverlay.tsx
- index.ts
- devDependencies
- GggAuthState
- i18n.test.mjs
- secure_store.rs
- build-tauri
- build_http_client
- tauriMock.ts
- wdio.conf.mjs
- EquipSlot
- 2. Modais e Diálogos
- CharacterStatsContent.tsx
- @semantic-release/changelog@^8.0.0
- sync-version.mjs
- test
- SkillsTab.tsx
- steps
- env
- release
- on
- @types/react-dom@^19.1.6
- AGENTS.md

## God Nodes (most connected - your core abstractions)
1. `App()` - 41 edges
2. `SkillTreeModal()` - 35 edges
3. `InGameOverlay()` - 31 edges
4. `useBuildStore` - 25 edges
5. `EquipSlot` - 22 edges
6. `with` - 20 edges
7. `react` - 20 edges
8. `SettingsModal()` - 20 edges
9. `hasLocalStorage()` - 19 edges
10. `react-i18next` - 18 edges

## Surprising Connections (you probably didn't know these)
- `Colar Item Manualmente (`paste`) e Escolha de Slot (`pendingSlotChoice`)` --references--> `parsePoe2Item()`  [INFERRED]
  APP-MAP.md → src/lib/itemParser.ts
- `Integração no Frontend` --references--> `resolveNodeForClass()`  [INFERRED]
  docs/skilltree-assets.md → src/lib/skillTree.ts
- `Architecture & Directory Layout` --references--> `CharacterBuild`  [INFERRED]
  AGENTS.md → src/types/poe.ts
- `Architecture & Directory Layout` --references--> `EquipSlot`  [INFERRED]
  AGENTS.md → src/types/poe.ts
- `Architecture & Directory Layout` --references--> `ParsedItem`  [INFERRED]
  AGENTS.md → src/types/poe.ts

## Import Cycles
- 1-file cycle: `src-tauri/src/item_capture.rs -> src-tauri/src/item_capture.rs`

## Communities (60 total, 11 thin omitted)

### Community 0 - "with"
Cohesion: 0.09
Nodes (23): runs-on, steps, runs-on, steps, jobs, audit-js, audit-rust, name (+15 more)

### Community 2 - "check-ci"
Cohesion: 0.33
Nodes (6): outputs, permissions, runs-on, check-ci, skip_ci, checks

### Community 3 - "observability.rs"
Cohesion: 0.06
Nodes (56): APP_LOCALE_REF, buffer_mutex(), clear_buffer(), current_locale(), drain_buffer(), EVENT_BUFFER, flush_events_async(), FLUSH_INTERVAL_SECS (+48 more)

### Community 4 - "lib.rs"
Cohesion: 0.07
Nodes (32): attach_builds_browser_menu(), builds_browser_cache_path(), BUILDS_BROWSER_DEFAULT_URL, BUILDS_BROWSER_LABEL, is_allowed_builds_browser_url(), is_valid_mobalytics_url(), load_last_builds_url(), open_builds_browser() (+24 more)

### Community 5 - "ggg_oauth.rs"
Cohesion: 0.09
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

### Community 11 - "statCalculator.ts"
Cohesion: 0.08
Nodes (45): buildNameCandidates(), byIdCache, DOT_ONLY_SKILLS, FALLBACK_SUPPORT_MODS, GemAttributeTone, GemCatalog, GemCatalogEntry, GemLevelEntry (+37 more)

### Community 12 - "README.md"
Cohesion: 0.04
Nodes (43): Extract PoE 2 Skill Tree Assets, Steps, [0.1.0] - 2026-12-21, 1.0.0 (2026-12-22), Adicionado, Bug Fixes, Changelog, Features (+35 more)

### Community 14 - "capture_poe2_item_from_cursor"
Cohesion: 0.25
Nodes (8): capture_poe2_item_from_cursor(), enum_poe2_window_proc(), find_poe2_window(), get_process_name_for_hwnd(), is_own_process_hwnd(), is_poe2_hwnd(), read_clipboard_text(), write_clipboard_text()

### Community 16 - "compilerOptions"
Cohesion: 0.17
Nodes (11): compilerOptions, esModuleInterop, ignoreDeprecations, module, moduleResolution, outDir, rootDir, skipLibCheck (+3 more)

### Community 19 - "with"
Cohesion: 0.12
Nodes (16): with, args, cache, components, fetch-depth, node-version, persist-credentials, prerelease (+8 more)

### Community 20 - "poe.ts"
Cohesion: 0.08
Nodes (59): @tauri-apps/api, LocalPobBuildInfo, SettingsModal(), handleLoadLocalPob(), handleLogin(), handleLogout(), handleRefreshCharacters(), handleSelectCharacter() (+51 more)

### Community 22 - "poe.ts"
Cohesion: 0.12
Nodes (35): isValidBuildShape(), loadSavedBuild(), normalizeAttributeChoices(), saveBuild(), VALID_ATTRIBUTE_CHOICES, buildEffectiveEquipmentSnapshot(), deleteSavedItemSet(), loadSavedItemSets() (+27 more)

### Community 23 - "CurrencyExchangeModal.tsx"
Cohesion: 0.09
Nodes (41): CurrencyExchangeModal(), loadMarkets(), CurrencyExchangeModalProps, CurrencyRefreshButton(), CurrencyRefreshButtonProps, FilterMode, formatCooldownLabel(), loadCachedExchange() (+33 more)

### Community 24 - "dependencies"
Cohesion: 0.09
Nodes (23): dependencies, @fontsource/inter@^5.3.2, @fontsource/jetbrains-mono@^5.3.1, i18next@^27.2.16, lucide-react@^1.94.0, react@^19.1.0, react-dom@^19.1.0, react-i18next@^18.0.4 (+15 more)

### Community 25 - "SkillTreeModal.tsx"
Cohesion: 0.08
Nodes (49): ATTR_COLORS, ATTR_SHORT, AttrPickerState, Camera, drawSkillTreeCanvas(), DrawSkillTreeParams, getBackgroundCanvas(), getNodeRadius() (+41 more)

### Community 26 - "poe2-extractor/src/main.rs"
Cohesion: 0.10
Nodes (16): build_paths(), BundledFile, BundleInfo, clean_poe_markup(), DatTable, DatTable<'a>, filepath_hash(), main() (+8 more)

### Community 28 - "itemParser.ts"
Cohesion: 0.21
Nodes (14): CapturedItemResolution, getAmbiguousSlotsForItem(), isMetadataLine(), mapItemClassToSlot(), parseNumber(), parsePoe2Item(), parseRange(), resolveCapturedItem() (+6 more)

### Community 29 - "with"
Cohesion: 0.07
Nodes (32): concurrency, cancel-in-progress, group, jobs, tauri-e2e, web-e2e, name, on (+24 more)

### Community 30 - "package.json"
Cohesion: 0.12
Nodes (16): @semantic-release/exec@^8.0.1, @semantic-release/git@^12.0.0, @types/react@^19.1.8, typescript@~6.0.3, @wdio/local-runner@^10.2.0, @wdio/spec-reporter@^10.2.0, name, private (+8 more)

### Community 31 - "App.tsx"
Cohesion: 0.08
Nodes (19): react, App(), handleConfirmSaveSet(), handleImportPob(), handleOpenBuildsBrowser(), handleParseManualItem(), handleReadClipboard(), importRawItemText() (+11 more)

### Community 32 - "scripts"
Cohesion: 0.22
Nodes (9): scripts, build, dev, lint, preview, tauri, test, test:e2e (+1 more)

### Community 33 - "vite"
Cohesion: 0.25
Nodes (6): @sentry/vite-plugin@^11.29.0, vite@^8.0.16, @vitejs/plugin-react@^6.0.2, @sentry/vite-plugin, vite, @vitejs/plugin-react

### Community 34 - "currency_exchange.rs"
Cohesion: 0.15
Nodes (18): ApiCurrencyExchangeResponse, CACHED_TRADE_STATS, CurrencyExchangeResult, CurrencyMarket, FETCH_COOLDOWN_SECS, fetch_currency_exchange(), fetch_hour(), fetch_poe2_trade_stats() (+10 more)

### Community 35 - "poe2Balance.test.mjs"
Cohesion: 0.17
Nodes (4): CLASS_BASE_EXPECTATIONS, gemCatalog, require, skillTree

### Community 36 - "InGameOverlay.tsx"
Cohesion: 0.07
Nodes (21): formatClock(), formatDate(), getDefaultPositions(), getDefaultSizes(), InGameOverlay(), clampPosition(), handleResetLayout(), handleTitlePointerMove() (+13 more)

### Community 37 - "index.ts"
Cohesion: 0.07
Nodes (35): ErrorBoundary, ErrorBoundaryInner, ErrorBoundaryState, formatKeyboardEvent(), SettingsOverlayTab(), SettingsOverlayTabProps, applyDocumentLocale(), detectInitialLocale() (+27 more)

### Community 38 - "devDependencies"
Cohesion: 0.10
Nodes (21): devDependencies, eslint@^10.17.0, @eslint/js@^10.0.1, eslint-plugin-react-hooks@^7.1.1, linkedom@^0.18.15, semantic-release@^26.0.3, @tauri-apps/cli@^2, @types/pako@^3.0.0 (+13 more)

### Community 39 - "GggAuthState"
Cohesion: 0.33
Nodes (8): fetch_ggg_character_detail(), fetch_ggg_characters(), get_ggg_auth_status(), get_stored_token(), GggAuthState, GggAuthStatus, logout_ggg(), validate_client_id()

### Community 41 - "secure_store.rs"
Cohesion: 0.31
Nodes (6): ACCOUNT_NAME, delete_ggg_token(), entry(), load_ggg_token(), save_ggg_token(), SERVICE_NAME

### Community 42 - "build-tauri"
Cohesion: 0.12
Nodes (16): if, needs, permissions, runs-on, concurrency, cancel-in-progress, group, if (+8 more)

### Community 43 - "build_http_client"
Cohesion: 0.33
Nodes (4): fetch_poe2_static_items(), StaticItemIcon, build_http_client(), SHARED_HTTP_CLIENT

### Community 44 - "tauriMock.ts"
Cohesion: 0.27
Nodes (7): encodePob2XmlToCode(), installTauriMock(), TauriMockOptions, pako@^3.0.3, @playwright/test@^1.66.1, pako, @playwright/test

### Community 45 - "wdio.conf.mjs"
Cohesion: 0.20
Nodes (4): appBinary, config, __dirname, projectRoot

### Community 46 - "EquipSlot"
Cohesion: 0.14
Nodes (23): Architecture & Directory Layout, lucide-react, SavedSetsModal, CatalogModal(), CatalogModalProps, EquipmentPaperdoll(), EquipmentPaperdollProps, PAPERDOLL_SLOTS (+15 more)

### Community 47 - "2. Modais e Diálogos"
Cohesion: 0.13
Nodes (13): 1. Telas Principais, 2. Modais e Diálogos, 3. Onde Encontrar Lógica Compartilhada, Catálogo de Itens (`catalog`), Colar Item Manualmente (`paste`) e Escolha de Slot (`pendingSlotChoice`), Configurações (`settingsAccount` / `settingsOverlay`), Câmbio de Moedas (`currency`), Ficha do Personagem (`characterSheet`) (+5 more)

### Community 48 - "CharacterStatsContent.tsx"
Cohesion: 0.24
Nodes (10): react-i18next, CharacterSheetModal, CharacterSheetModal(), CharacterSheetModalProps, CharacterStatsContent(), renderStatDelta(), CharacterStatsContentProps, CharacterStatsTab (+2 more)

### Community 50 - "sync-version.mjs"
Cohesion: 0.18
Nodes (9): cargoLockPath, cargoToml, cargoTomlPath, pkg, pkgPath, root, tauriConf, tauriConfPath (+1 more)

### Community 51 - "test"
Cohesion: 0.18
Nodes (12): strategy, args, platform, rust-ci, include, platform, if, needs (+4 more)

### Community 52 - "SkillsTab.tsx"
Cohesion: 0.16
Nodes (20): formatDiff(), SkillsTab(), useItemIconsMap(), formatGemTags(), getCachedGemCatalog(), getGemAttributeTone(), loadGemCatalog(), COMMON_BASE_PREFIXES (+12 more)

### Community 53 - "steps"
Cohesion: 0.28
Nodes (13): steps, steps, steps, steps, steps, continue-on-error, id, if (+5 more)

### Community 54 - "env"
Cohesion: 0.25
Nodes (8): GITHUB_TOKEN, POETIPS_SENTRY_DSN, POETIPS_SUPABASE_ANON_KEY, POETIPS_SUPABASE_URL, SENTRY_AUTH_TOKEN, VITE_SENTRY_DSN, VITE_SENTRY_RELEASE, env

### Community 55 - "release"
Cohesion: 0.20
Nodes (10): release, released, version, issues, pull-requests, if, needs, outputs (+2 more)

### Community 56 - "on"
Cohesion: 0.29
Nodes (7): on, pull_request, push, workflow_dispatch, branches, branches, tags

### Community 60 - "AGENTS.md"
Cohesion: 0.40
Nodes (3): Code & Workflow Conventions, Common Commands, Project Overview

## Knowledge Gaps
- **2 isolated node(s):** `poe2-extractor`, `exilehud`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 527 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **11 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react-i18next` connect `CharacterStatsContent.tsx` to `poe.ts`, `CurrencyExchangeModal.tsx`, `dependencies`, `SkillTreeModal.tsx`, `package.json`, `App.tsx`, `InGameOverlay.tsx`, `index.ts`, `EquipSlot`, `SkillsTab.tsx`?**
  _High betweenness centrality (0.075) - this node is a cross-community bridge._
- **What connects `poe2-extractor`, `exilehud` to the rest of the system?**
  _2 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `with` be split into smaller, more focused modules?**
  _Cohesion score 0.09057971014492754 - nodes in this community are weakly interconnected._
- **Why does `pako` connect `tauriMock.ts` to `parsers.test.mjs`, `poe.ts`, `package.json`?**
  _High betweenness centrality (0.069) - this node is a cross-community bridge._
- **Should `item_capture.rs` be split into smaller, more focused modules?**
  _Cohesion score 0.04 - nodes in this community are weakly interconnected._
- **Why does `react` connect `App.tsx` to `poe.ts`, `poe.ts`, `CurrencyExchangeModal.tsx`, `dependencies`, `SkillTreeModal.tsx`, `package.json`, `InGameOverlay.tsx`, `index.ts`, `EquipSlot`, `CharacterStatsContent.tsx`, `SkillsTab.tsx`?**
  _High betweenness centrality (0.066) - this node is a cross-community bridge._
- **Should `observability.rs` be split into smaller, more focused modules?**
  _Cohesion score 0.06169772256728778 - nodes in this community are weakly interconnected._