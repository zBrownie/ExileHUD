# Graph Report - poetips  (2026-12-22)

## Corpus Check
- 90 files · ~168,558 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 2, .example 1, .icns 1)

## Summary
- 1101 nodes · 2238 edges · 57 communities (47 shown, 10 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 22 edges (avg confidence: 0.87)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `ba20202d`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- package.json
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
- useBuildStore.ts
- devDependencies
- App.tsx
- scripts
- vite
- currency_exchange.rs
- InGameOverlay.tsx
- index.ts
- eslint.config.js
- GggAuthState
- i18n.test.mjs
- secure_store.rs
- useWindowControls
- build_http_client
- poe2Mods.ts
- gggApi.ts
- AGENTS.md
- CharacterStatsContent.tsx
- pobParser.ts
- SettingsModal.tsx
- sync-version.mjs
- test
- build-tauri
- steps
- env
- release
- on

## God Nodes (most connected - your core abstractions)
1. `App()` - 40 edges
2. `SkillTreeModal()` - 35 edges
3. `InGameOverlay()` - 31 edges
4. `useBuildStore` - 25 edges
5. `EquipSlot` - 22 edges
6. `SettingsModal()` - 20 edges
7. `hasLocalStorage()` - 19 edges
8. `react` - 19 edges
9. `react-i18next` - 18 edges
10. `useAppStore` - 18 edges

## Surprising Connections (you probably didn't know these)
- `Integração no Frontend` --references--> `resolveNodeForClass()`  [INFERRED]
  docs/skilltree-assets.md → src/lib/skillTree.ts
- `Architecture & Directory Layout` --references--> `CharacterBuild`  [INFERRED]
  AGENTS.md → src/types/poe.ts
- `Architecture & Directory Layout` --references--> `ParsedItem`  [INFERRED]
  AGENTS.md → src/types/poe.ts
- `Architecture & Directory Layout` --references--> `EquipSlot`  [INFERRED]
  AGENTS.md → src/types/poe.ts
- `AppStoreState` --references--> `AppTheme`  [EXTRACTED]
  src/stores/useAppStore.ts → src/types/poe.ts

## Import Cycles
- 1-file cycle: `src-tauri/src/item_capture.rs -> src-tauri/src/item_capture.rs`

## Communities (57 total, 10 thin omitted)

### Community 0 - "package.json"
Cohesion: 0.15
Nodes (12): @tauri-apps/plugin-clipboard-manager@^2.5.0, linkedom@^0.18.15, @semantic-release/changelog@^8.0.0, @types/react-dom@^19.1.6, name, private, type, version (+4 more)

### Community 2 - "App.tsx"
Cohesion: 0.13
Nodes (28): Architecture & Directory Layout, lucide-react, react, react-i18next, @tauri-apps/api, CatalogModal, SavedSetsModal, CatalogModal() (+20 more)

### Community 3 - "observability.rs"
Cohesion: 0.06
Nodes (58): ENV_KEYS, load_dev_env(), main(), APP_LOCALE_REF, buffer_mutex(), clear_buffer(), current_locale(), drain_buffer() (+50 more)

### Community 4 - "lib.rs"
Cohesion: 0.07
Nodes (32): attach_builds_browser_menu(), builds_browser_cache_path(), BUILDS_BROWSER_DEFAULT_URL, BUILDS_BROWSER_LABEL, is_allowed_builds_browser_url(), is_valid_mobalytics_url(), load_last_builds_url(), open_builds_browser() (+24 more)

### Community 5 - "ggg_oauth.rs"
Cohesion: 0.10
Nodes (15): extract_query_param(), GGG_API_BASE, GGG_AUTHORIZE_URL, GGG_TOKEN_URL, OAUTH_TIMEOUT_SECS, OAuthSessionInfo, OAuthTokenApiResponse, percent_encode() (+7 more)

### Community 6 - "client_log.rs"
Cohesion: 0.09
Nodes (19): ClientLogState, ClientLogStatus, extract_zone_from_log_line(), find_default_client_log(), get_client_log_status(), set_client_log_path(), start_client_log_watcher(), test_extract_zone_from_log_line() (+11 more)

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
Nodes (15): with, args, cache, fetch-depth, node-version, persist-credentials, prerelease, ref (+7 more)

### Community 20 - "storage.ts"
Cohesion: 0.19
Nodes (25): useTauriEvents(), getGggAuthStatus(), DEFAULT_CAPTURE_HOTKEY, DEFAULT_HOTKEY, DEFAULT_OPACITY, getStoredCaptureHotkey(), getStoredGggActiveCharacter(), getStoredGggClientId() (+17 more)

### Community 22 - "[0.1.0] - 2026-12-21"
Cohesion: 0.50
Nodes (3): [0.1.0] - 2026-12-21, Adicionado, Changelog

### Community 23 - "CurrencyExchangeModal.tsx"
Cohesion: 0.16
Nodes (23): CurrencyExchangeModal(), loadMarkets(), CurrencyExchangeModalProps, CurrencyRefreshButton(), CurrencyRefreshButtonProps, FilterMode, formatCooldownLabel(), loadCachedExchange() (+15 more)

### Community 24 - "dependencies"
Cohesion: 0.10
Nodes (21): dependencies, @fontsource/inter@^5.3.2, @fontsource/jetbrains-mono@^5.3.1, i18next@^27.2.16, lucide-react@^1.94.0, react@^19.1.0, react-dom@^19.1.0, react-i18next@^18.0.4 (+13 more)

### Community 25 - "SkillTreeModal.tsx"
Cohesion: 0.06
Nodes (67): ATTR_COLORS, ATTR_SHORT, AttrPickerState, Camera, drawSkillTreeCanvas(), DrawSkillTreeParams, getBackgroundCanvas(), getNodeRadius() (+59 more)

### Community 26 - "poe2-extractor/src/main.rs"
Cohesion: 0.10
Nodes (16): build_paths(), BundledFile, BundleInfo, clean_poe_markup(), DatTable, DatTable<'a>, filepath_hash(), main() (+8 more)

### Community 28 - "itemParser.ts"
Cohesion: 0.19
Nodes (15): CapturedItemResolution, getAmbiguousSlotsForItem(), isMetadataLine(), mapItemClassToSlot(), parseNumber(), parsePoe2Item(), parseRange(), resolveCapturedItem() (+7 more)

### Community 29 - "useBuildStore.ts"
Cohesion: 0.19
Nodes (19): SavedSetsModalProps, deleteSavedItemSet(), loadSavedItemSets(), persistSavedItemSets(), saveItemSet(), BuildStatsSummary, BuildStoreState, CharacterInfoUpdate (+11 more)

### Community 30 - "devDependencies"
Cohesion: 0.12
Nodes (17): devDependencies, eslint@^10.17.0, semantic-release@^26.0.3, @semantic-release/exec@^8.0.1, @semantic-release/git@^12.0.0, @tauri-apps/cli@^2, @types/pako@^3.0.0, @types/react@^19.1.8 (+9 more)

### Community 31 - "App.tsx"
Cohesion: 0.13
Nodes (12): App(), handleConfirmSaveSet(), handleImportPob(), handleOpenBuildsBrowser(), handleParseManualItem(), handleReadClipboard(), importRawItemText(), CurrencyExchangeModal (+4 more)

### Community 32 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, lint, preview, tauri, test

### Community 33 - "vite"
Cohesion: 0.25
Nodes (6): @sentry/vite-plugin@^11.29.0, vite@^8.0.16, @vitejs/plugin-react@^6.0.2, @sentry/vite-plugin, vite, @vitejs/plugin-react

### Community 34 - "currency_exchange.rs"
Cohesion: 0.15
Nodes (18): ApiCurrencyExchangeResponse, CACHED_TRADE_STATS, CurrencyExchangeResult, CurrencyMarket, FETCH_COOLDOWN_SECS, fetch_currency_exchange(), fetch_hour(), fetch_poe2_trade_stats() (+10 more)

### Community 36 - "InGameOverlay.tsx"
Cohesion: 0.08
Nodes (20): formatClock(), formatDate(), getDefaultPositions(), getDefaultSizes(), InGameOverlay(), clampPosition(), handleResetLayout(), handleTitlePointerMove() (+12 more)

### Community 37 - "index.ts"
Cohesion: 0.07
Nodes (34): ErrorBoundary, ErrorBoundaryInner, ErrorBoundaryState, formatKeyboardEvent(), SettingsOverlayTab(), SettingsOverlayTabProps, applyDocumentLocale(), detectInitialLocale() (+26 more)

### Community 38 - "eslint.config.js"
Cohesion: 0.29
Nodes (6): @eslint/js@^10.0.1, eslint-plugin-react-hooks@^7.1.1, typescript-eslint@^8.76.0, @eslint/js, eslint-plugin-react-hooks, typescript-eslint

### Community 39 - "GggAuthState"
Cohesion: 0.33
Nodes (8): fetch_ggg_character_detail(), fetch_ggg_characters(), get_ggg_auth_status(), get_stored_token(), GggAuthState, GggAuthStatus, logout_ggg(), validate_client_id()

### Community 41 - "secure_store.rs"
Cohesion: 0.31
Nodes (6): ACCOUNT_NAME, delete_ggg_token(), entry(), load_ggg_token(), save_ggg_token(), SERVICE_NAME

### Community 43 - "build_http_client"
Cohesion: 0.33
Nodes (4): fetch_poe2_static_items(), StaticItemIcon, build_http_client(), SHARED_HTTP_CLIENT

### Community 44 - "poe2Mods.ts"
Cohesion: 0.20
Nodes (18): ModAdder(), applyResult(), handleSubmit(), selectTemplate(), ModAdderProps, BUILTIN_POE2_MODS, extractQueryNumbers(), getInitialPoe2Mods() (+10 more)

### Community 45 - "gggApi.ts"
Cohesion: 0.16
Nodes (14): fetchGggCharacterBuild(), GGG_SLOT_MAP, GggAuthStatus, GggCharacterSummary, GggRawGem, GggRawItem, GggRawProperty, GggSessionInfo (+6 more)

### Community 46 - "AGENTS.md"
Cohesion: 0.40
Nodes (3): Code & Workflow Conventions, Common Commands, Project Overview

### Community 47 - "CharacterStatsContent.tsx"
Cohesion: 0.26
Nodes (10): CharacterSheetModal, CharacterSheetModal(), CharacterSheetModalProps, CharacterStatsContent(), renderStatDelta(), CharacterStatsTab, ClassCrestSvg(), formatDiff() (+2 more)

### Community 48 - "pobParser.ts"
Cohesion: 0.20
Nodes (13): pako@^3.0.3, pako, SettingsModalProps, UseTauriEventsOptions, decodeBase64UrlToUint8Array(), extractSkillGroups(), inflateWithLimit(), parsePob2Code() (+5 more)

### Community 49 - "SettingsModal.tsx"
Cohesion: 0.31
Nodes (13): LocalPobBuildInfo, SettingsModal(), handleLogin(), handleLogout(), handleRefreshCharacters(), handleSelectCharacter(), fetchGggCharacters(), logoutGgg() (+5 more)

### Community 50 - "sync-version.mjs"
Cohesion: 0.18
Nodes (8): cargoToml, cargoTomlPath, pkg, pkgPath, root, tauriConf, tauriConfPath, updatedCargoToml

### Community 51 - "test"
Cohesion: 0.22
Nodes (10): strategy, args, platform, test, include, platform, fail-fast, matrix (+2 more)

### Community 52 - "build-tauri"
Cohesion: 0.22
Nodes (8): if, needs, runs-on, jobs, build-tauri, name, permissions, contents

### Community 53 - "steps"
Cohesion: 0.36
Nodes (9): steps, steps, id, if, name, run, uses, working-directory (+1 more)

### Community 54 - "env"
Cohesion: 0.25
Nodes (8): GITHUB_TOKEN, POETIPS_SENTRY_DSN, POETIPS_SUPABASE_ANON_KEY, POETIPS_SUPABASE_URL, SENTRY_AUTH_TOKEN, VITE_SENTRY_DSN, VITE_SENTRY_RELEASE, env

### Community 55 - "release"
Cohesion: 0.29
Nodes (7): release, released, version, if, needs, outputs, runs-on

### Community 56 - "on"
Cohesion: 0.33
Nodes (6): on, pull_request, push, branches, branches, tags

## Knowledge Gaps
- **2 isolated node(s):** `exilehud`, `poe2-extractor`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 431 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **10 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react-i18next` connect `App.tsx` to `package.json`, `CharacterStatsContent.tsx`, `CurrencyExchangeModal.tsx`, `dependencies`, `SkillTreeModal.tsx`, `InGameOverlay.tsx`, `index.ts`, `poe2Mods.ts`, `CharacterStatsContent.tsx`, `SettingsModal.tsx`?**
  _High betweenness centrality (0.073) - this node is a cross-community bridge._
- **What connects `exilehud`, `poe2-extractor` to the rest of the system?**
  _2 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `item_capture.rs` be split into smaller, more focused modules?**
  _Cohesion score 0.04 - nodes in this community are weakly interconnected._
- **Why does `react` connect `App.tsx` to `package.json`, `CharacterStatsContent.tsx`, `storage.ts`, `CurrencyExchangeModal.tsx`, `dependencies`, `SkillTreeModal.tsx`, `useBuildStore.ts`, `InGameOverlay.tsx`, `index.ts`, `poe2Mods.ts`, `CharacterStatsContent.tsx`, `SettingsModal.tsx`?**
  _High betweenness centrality (0.070) - this node is a cross-community bridge._
- **Should `App.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.1337126600284495 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `App.tsx` to `package.json`, `CharacterStatsContent.tsx`, `CurrencyExchangeModal.tsx`, `dependencies`, `SkillTreeModal.tsx`, `InGameOverlay.tsx`, `index.ts`, `poe2Mods.ts`, `CharacterStatsContent.tsx`, `SettingsModal.tsx`?**
  _High betweenness centrality (0.064) - this node is a cross-community bridge._
- **Should `observability.rs` be split into smaller, more focused modules?**
  _Cohesion score 0.05543859649122807 - nodes in this community are weakly interconnected._