<div align="center">
  <img src="public/logo.svg" alt="ExileHUD Logo" width="84" height="84" />

  <h1>ExileHUD</h1>

  <p>
    <strong>Overlay desktop leve para Path of Exile 2</strong><br />
    Compare itens no jogo, simule ganhos de stats, explore a árvore de passivas e sincronize builds do Path of Building 2.
  </p>

  <p>
    <a href="README.md">English</a> · <strong>Português (BR)</strong>
  </p>

  <p>
    <a href="https://github.com/zBrownie/ExileHUD/releases"><img src="https://img.shields.io/github/v/release/zBrownie/ExileHUD?style=flat-square&color=d4a843" alt="Release" /></a>
    <a href="https://github.com/zBrownie/ExileHUD/actions/workflows/release.yml"><img src="https://img.shields.io/github/actions/workflow/status/zBrownie/ExileHUD/release.yml?branch=main&style=flat-square&label=CI" alt="Status do CI" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-green.svg?style=flat-square" alt="Licença: MIT" /></a>
    <img src="https://img.shields.io/badge/Tauri-v2-24C8D8?style=flat-square&logo=tauri&logoColor=white" alt="Tauri v2" />
    <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 19" />
    <img src="https://img.shields.io/badge/TypeScript-6-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Rust-2024-000000?style=flat-square&logo=rust&logoColor=white" alt="Rust" />
  </p>
</div>

---

## Funcionalidades

- **Captura de Itens (`Ctrl+C`) & Comparação de Stats:** Interpreta itens copiados do Path of Exile 2 ou do trade e simula ganhos e perdas exatos de stats/DPS por slot de equipamento.
- **Importação do Path of Building 2:** Decodifica códigos Base64/zlib do PoB2 ou carrega arquivos `.xml` locais diretamente da sua máquina.
- **Árvore de Passivas Interativa:** Navegue, pesquise e planeje passivas com cálculo de menor caminho, escolha de atributos (`STR`/`DEX`/`INT`) e suporte a ascendências.
- **Ficha de Personagem & Conjuntos Salvos:** Visualize o paperdoll de equipamentos, cálculo de dano de gemas, adição/teste de mods e salve conjuntos completos de itens para comparação.
- **Consulta de Currency Exchange:** Consulte taxas de câmbio de moedas e referências de itens sem sair do overlay.
- **Sincronização GGG OAuth2 (PKCE):** Autenticação segura pelo navegador com tokens armazenados exclusivamente no backend Rust via gerenciador de credenciais do sistema (`keyring`), nunca no frontend.
- **Auto-Sync via `Client.txt`:** Monitora trocas de zona no log do PoE 2 para manter o personagem ativo sincronizado automaticamente.
- **Overlay & System Tray:** Atalho global configurável (`Alt+P` padrão), modo compacto in-game, tema claro/escuro, controle de opacidade e suporte a `pt-BR` e `en-US`.

---

## Stack Tecnológica

| Camada | Tecnologias |
| --- | --- |
| **Shell Desktop & Backend** | [Tauri v2](https://v2.tauri.app/), Rust (Edition 2024), `reqwest`, `keyring`, `windows-sys` |
| **Frontend** | [React 19](https://react.dev/), TypeScript (strict), [Vite](https://vite.dev/), [Zustand](https://zustand-demo.pmnd.rs/), [i18next](https://www.i18next.com/), `lucide-react` |
| **Testes & QA** | Test runner nativo do Node.js (`node --test`), `cargo test`, [Playwright](https://playwright.dev/), WebdriverIO |
| **CI/CD & Releases** | GitHub Actions (`windows-latest`, `ubuntu-22.04`, `macos-latest`), Semantic Release |

---

## Como Começar

### Pré-requisitos

- [Node.js](https://nodejs.org/) (LTS) & [pnpm](https://pnpm.io/) (`pnpm@10`)
- [Rust](https://www.rust-lang.org/tools/install) (toolchain stable)
- **Windows:** Visual Studio Build Tools (*Desenvolvimento para desktop com C++*)
- **Linux (Ubuntu/Debian):** `libwebkit2gtk-4.1-dev libappindicator3-dev librsvg2-dev patchelf libssl-dev`

### Instalação & Desenvolvimento

```powershell
# Clone o repositório
git clone https://github.com/zBrownie/ExileHUD.git
cd ExileHUD

# Instale as dependências do frontend
pnpm install

# Inicie o app Tauri em modo de desenvolvimento (Vite + backend Rust)
pnpm tauri dev
```

### Build de Produção

```powershell
pnpm tauri build
```

---

## Scripts & Testes

| Comando | Descrição |
| --- | --- |
| `pnpm dev` | Inicia o servidor de desenvolvimento Vite (`http://localhost:1420`) |
| `pnpm build` | Executa checagem de tipos (`tsc`) e gera o bundle de produção |
| `pnpm lint` | Executa o ESLint em `src/` |
| `pnpm test` | Compila os módulos de teste e executa os testes unitários (`tests/*.test.mjs`) |
| `pnpm test:e2e` | Executa os testes E2E web com Playwright |
| `pnpm test:e2e:tauri` | Executa os testes E2E nativos do Tauri com WebdriverIO |
| `cargo test` | Executa os testes do backend Rust (dentro de `src-tauri/`) |

---

## Estrutura do Projeto

```text
├── src/                  # Frontend React + TypeScript
│   ├── components/       # Views do overlay, modais, canvas da skill tree, ficha do personagem
│   ├── hooks/            # Hooks de eventos Tauri e controles de janela
│   ├── i18n/             # Internacionalização (en-US e pt-BR)
│   ├── lib/              # Parsers de itens/PoB2, calculadoras de stats/DPS e lógica da skill tree
│   ├── stores/           # Stores de estado (Zustand)
│   └── styles/           # Folhas de estilo CSS modulares
├── src-tauri/            # Backend Rust (Tauri v2)
│   └── src/              # OAuth2 PKCE, keyring, monitoramento do Client.txt, captura de itens
├── public/               # Dados estáticos do PoE 2 (skill tree, gemas) e assets extraídos
├── scripts/              # CLI extrator de assets do PoE 2 e script de sincronização de versão
├── tests/                # Testes unitários (parsers, stats, storage, paridade de i18n)
├── e2e/                  # Testes E2E web (Playwright) e nativos Tauri (WebdriverIO)
└── docs/                 # Documentação de extração de assets e analytics
```

---

## Documentação & Links

- [Guia de Extração de Assets](docs/skilltree-assets.md) — Como extrair e atualizar os ícones da árvore de passivas e imagens de itens de `Bundles2` a partir da instalação local do PoE 2.
- [Changelog](CHANGELOG.md) — Histórico de versões e mudanças relevantes.

---

## Contribuindo

Contribuições, relatos de bugs e sugestões de funcionalidades são bem-vindos!

1. Faça um fork do repositório e crie uma branch a partir da `main`.
2. Garanta que toda string visível ao usuário seja adicionada em `src/i18n/locales/en-US.ts` e `src/i18n/locales/pt-BR.ts`.
3. Execute `pnpm test`, `pnpm build` e `cargo test` (em `src-tauri/`) antes de abrir um Pull Request.

---

## Licença

O código-fonte deste projeto está licenciado sob a [Licença MIT](LICENSE).  
Os assets e dados do jogo Path of Exile 2 em `public/assets/` e `public/data/` pertencem à Grinding Gear Games.

---

<p align="center">
  <sub>ExileHUD é uma ferramenta feita pela comunidade e não possui afiliação ou endosso da Grinding Gear Games.</sub>
</p>
