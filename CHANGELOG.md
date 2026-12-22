# Changelog

## [0.1.0] - 2026-12-21

### Adicionado
- Overlay desktop para Path of Exile 2 com atalho global configurável (`Alt+P`), tema claro/escuro e controle de opacidade.
- Parser de itens (`Ctrl+C`) e calculadora de deltas de stats por slot.
- Importação de builds do Path of Building 2 via código Base64/zlib e arquivos `.xml` locais.
- Autenticação OAuth2 (PKCE) com a GGG e armazenamento seguro do token no Windows Credential Manager.
- Monitoramento automático de `Client.txt` para Auto-Sync ao trocar de zona.
- Suíte de testes unitários para frontend (`pnpm test`) e backend Rust (`cargo test`).
