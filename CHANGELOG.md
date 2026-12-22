# 1.0.0 (2026-12-22)

### Bug Fixes

* add macos-private-api feature to tauri dependency ([affaee2](https://github.com/zBrownie/ExileHUD/commit/affaee227762c4c1aae5e10d21b68561c67fe430))
* release fix ([dcccd38](https://github.com/zBrownie/ExileHUD/commit/dcccd384cc3492ae2c529ea762755614951c6500))
* release fix ([68652d2](https://github.com/zBrownie/ExileHUD/commit/68652d2123425b7afa3985444cb0ab361ff08758))

### Features

* e2e test ([a30b11a](https://github.com/zBrownie/ExileHUD/commit/a30b11ace77f6a4b68d7819c65b7271cd2afc83e))
* icon ([e7a8c2a](https://github.com/zBrownie/ExileHUD/commit/e7a8c2a107c0ecea227a63c4fe73ea68afb1fb36))
* initial ExileHUD release ([ba20202](https://github.com/zBrownie/ExileHUD/commit/ba20202da6bef839731cd1409053ade9388e7562))
* skip tests ([298f1e4](https://github.com/zBrownie/ExileHUD/commit/298f1e408e90972711919e885d58258d262cb5d4))

# Changelog

## [0.1.0] - 2026-12-21

### Adicionado
- Overlay desktop para Path of Exile 2 com atalho global configurável (`Alt+P`), tema claro/escuro e controle de opacidade.
- Parser de itens (`Ctrl+C`) e calculadora de deltas de stats por slot.
- Importação de builds do Path of Building 2 via código Base64/zlib e arquivos `.xml` locais.
- Autenticação OAuth2 (PKCE) com a GGG e armazenamento seguro do token no Windows Credential Manager.
- Monitoramento automático de `Client.txt` para Auto-Sync ao trocar de zona.
- Suíte de testes unitários para frontend (`pnpm test`) e backend Rust (`cargo test`).
