# ExileHUD — Path of Exile 2 Overlay

Overlay desktop leve (Tauri v2 + React + TypeScript) para comparação de itens, simulação de stats e sincronização de builds no **Path of Exile 2**.

## Funcionalidades

- **Leitura de Itens (`Ctrl+C`):** interpreta itens copiados do jogo/trade e simula ganhos/perdas de stats por slot.
- **Importação PoB2:** decodifica códigos de exportação Base64/zlib e lê arquivos `.xml` locais do *Path of Building (PoE2)*.
- **Integração GGG OAuth2 (PKCE):** autenticação segura no navegador com token mantido apenas na memória do backend Rust.
- **Auto-Sync via `Client.txt`:** monitora trocas de zona no log do jogo para atualizar o personagem ativo.
- **Overlay & Tray:** atalho global configurável (`Alt+P` padrão), tema claro/escuro e controle de opacidade.

## Pré-requisitos para Build

- [Node.js](https://nodejs.org/) + [pnpm](https://pnpm.io/)
- [Rust](https://www.rust-lang.org/) + Visual Studio Build Tools (Desktop development with C++)

## Desenvolvimento & Build

```powershell
pnpm install
pnpm tauri dev
```

Para gerar o build de release:

```powershell
pnpm tauri build
```

## Testes

```powershell
pnpm build
cd src-tauri
cargo test
```

## Documentação

- [Extração de Assets (Skill Tree & Itens)](docs/skilltree-assets.md) — como extrair e atualizar os ícones da árvore de passivas e imagens de itens de `Bundles2` a partir da instalação local do Path of Exile 2.
