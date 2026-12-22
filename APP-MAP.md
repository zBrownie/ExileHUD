# APP-MAP.md

Mapa rápido das telas, modais e janelas do **ExileHUD** para localizar arquivos e funcionalidades sem precisar varrer o repositório.

---

## 1. Telas Principais

### Modo Desktop (Workspace Principal)
- **Arquivo:** `src/App.tsx`
- **Estilos:** `src/styles/base.css`, `src/App.css`
- **O que tem:**
  - **Barra de título customizada:** status de sincronização do `Client.txt` (zona atual), alternância para Modo Overlay, atalho global, troca de tema (`dark`/`light`), acesso rápido às configurações, minimizar, maximizar e ocultar para a bandeja.
  - **Sidebar do personagem e build:** resumo da build (nome, nível, classe/ascendência, passivas, skill principal) com acesso à Ficha de Personagem, *paperdoll* de equipamentos (`src/components/EquipmentPaperdoll.tsx`), importação de código Base64 do PoB2, atalho para Conta/Builds e carregamento de build de exemplo.
  - **Faixa de KPIs:** Vida Máxima, EHP estimado, DPS da arma e Resistências (Fogo, Gelo, Raio, Caos) com deltas da simulação.
  - **Barra de ações:** leitura da área de transferência (`Ctrl+C`), abertura dos modais (Catálogo, Câmbio de Moedas, Salvar Set, Sets Salvos, Árvore de Passivas, Ficha de Personagem, Colar Texto) e botão para aplicar todas as alterações temporárias na build base.
  - **Comparador lado a lado:** item equipado original vs. simulação temporária (`src/components/ItemDetails.tsx`) com adição/remoção de mods (`src/components/ModAdder.tsx`) e rodapé de impacto total dos atributos (deltas).

### Modo Overlay In-Game
- **Arquivo:** `src/components/InGameOverlay.tsx`
- **Estilos:** `src/styles/overlay.css`
- **O que tem:**
  - **Dock lateral flutuante:** botões rápidos para alternar painéis, ler item do clipboard, abrir navegador de builds (`mobalytics.gg`), abrir modais (Catálogo, Câmbio, Árvore, Ficha, Configurações, Sets), voltar ao Modo Desktop ou ocultar o overlay.
  - **Painéis flutuantes arrastáveis e redimensionáveis** (posições e tamanhos persistidos em `localStorage`):
    - **Build (`build`):** edição rápida de classe/ascendência, *paperdoll* de equipamentos (`EquipmentPaperdoll.tsx`) e importação rápida.
    - **Comparação (`compare`):** item equipado vs. simulação temporária (`ItemDetails.tsx` + `ModAdder.tsx`), aplicar na base ou resetar slot.
    - **Status (`stats`):** resumo compacto da ficha de personagem (`CharacterStatsContent.tsx`).

### Navegador de Builds (Janela Secundária Tauri)
- **Arquivo:** `src-tauri/src/builds_browser.rs`
- **O que tem:**
  - Janela Webview dedicada do Tauri abrindo `https://mobalytics.gg/poe-2/builds` (com persistência da última URL visitada e suporte a links/vídeos permitidos do YouTube).

---

## 2. Modais e Diálogos

### Ficha do Personagem (`characterSheet`)
- **Arquivos:** `src/components/CharacterSheetModal.tsx`, `src/components/CharacterStatsContent.tsx`, `src/components/character/SkillsTab.tsx`
- **Estilos:** `src/styles/character-sheet.css`
- **O que tem:**
  - **Aba Status (`stats`):** atributos base (Força, Destreza, Inteligência), vida/mana/ES, defesas, resistências, DPS e zona atual do `Client.txt`.
  - **Aba Itens (`items`):** lista dos equipamentos efetivos (base + simulação) com seleção direta de slot.
  - **Aba Árvore (`tree`):** resumo dos bônus das passivas alocadas e botão para abrir o modal da Árvore de Passivas.
  - **Aba Skills (`skills`):** gerenciamento de grupos de gemas ativas e de suporte, seleção de skill principal, ajuste de nível/qualidade e cálculo de DPS da skill (`src/lib/skillDamageCalculator.ts`, `src/lib/gemCatalog.ts`).

### Árvore de Passivas (`skillTree`)
- **Arquivos:** `src/components/SkillTreeModal.tsx`, `src/components/skillTree/skillTreeCanvas.ts`, `src/lib/skillTree.ts`
- **Estilos:** `src/styles/skill-tree.css`
- **O que tem:**
  - Canvas interativo com zoom/pan, renderização dos nós, conexões e spritesheet de ícones (`public/assets/skilltree/`).
  - Busca de nós por nome/stat, alocação/desalocação com caminho mais curto e poda de nós desconectados, seleção de classe/ascendência e seletor de atributo em nós genéricos (`+5 Str/Dex/Int`), além de painel lateral com resumo dos stats da árvore.

### Configurações (`settingsAccount` / `settingsOverlay`)
- **Arquivos:** `src/components/SettingsModal.tsx`, `src/components/settings/SettingsOverlayTab.tsx`
- **Estilos:** `src/styles/modals.css`
- **O que tem:**
  - **Aba Conta e Builds (`account`):** login OAuth2 (PKCE) com a GGG (`src/lib/gggApi.ts`, `src-tauri/src/ggg_oauth.rs`), listagem/importação de personagens da conta e importação de builds locais do PoB2 em `.xml` (`src-tauri/src/pob_local.rs`).
  - **Aba Overlay e App (`overlay`):** idioma (`en-US` / `pt-BR`), tema, opacidade do overlay, atalhos globais (alternar overlay e capturar item), opt-in de telemetria, exportação de diagnóstico e abertura da pasta de logs.

### Câmbio de Moedas (`currency`)
- **Arquivos:** `src/components/CurrencyExchangeModal.tsx`, `src/lib/currencyExchange.ts`, `src-tauri/src/currency_exchange.rs`
- **O que tem:**
  - Consulta de cotações do mercado de moedas do PoE 2 por liga, filtros (todas, apenas currencies, com volume), busca de itens, cache local com cooldown de atualização e ícones estáticos.

### Catálogo de Itens (`catalog`)
- **Arquivos:** `src/components/CatalogModal.tsx`, `src/lib/itemCatalog.ts`
- **O que tem:**
  - Lista pesquisável de itens de referência/exemplo do PoE 2 com filtro por slot para carregar rapidamente na simulação.

### Sets Salvos (`savedSets`) e Salvar Set (`saveSet`)
- **Arquivos:** `src/components/SavedSetsModal.tsx` (e diálogo inline `saveSet` em `src/App.tsx`), `src/lib/itemSets.ts`
- **O que tem:**
  - Salvar o conjunto atual de equipamentos (base + overrides) com nome customizado, buscar sets salvos, ordenar por data, inspecionar itens do set, carregar para comparação, aplicar como build base ou excluir.

### Colar Item Manualmente (`paste`) e Escolha de Slot (`pendingSlotChoice`)
- **Arquivo:** `src/App.tsx` (modais inline)
- **O que tem:**
  - **`paste`:** área de texto para colar o texto bruto de um item copiado do PoE 2 e analisá-lo via `parsePoe2Item`.
  - **`pendingSlotChoice`:** diálogo exibido quando o item capturado pode ir em mais de um slot (ex.: `Weapon 1`/`Weapon 2` ou `Ring 1`/`Ring 2`), mostrando o item atualmente equipado em cada opção.

---

## 3. Onde Encontrar Lógica Compartilhada

- **Estado Global:** `src/stores/useAppStore.ts` (tema, opacidade, hotkeys, modo desktop/overlay, modal ativo, notificações) e `src/stores/useBuildStore.ts` (build ativa, slot selecionado, `testOverrides`, árvore, skills, sets salvos e cálculo de `previewStats`/deltas).
- **Eventos e Janela Tauri:** `src/hooks/useTauriEvents.ts`, `src/hooks/useWindowControls.ts`.
- **Parsers e Cálculos:** `src/lib/itemParser.ts`, `src/lib/pobParser.ts`, `src/lib/statCalculator.ts`, `src/lib/skillDamageCalculator.ts`, `src/lib/weaponUtils.ts`, `src/lib/poe2Mods.ts`.
- **Ícones e Assets:** `src/components/ItemIcon.tsx`, `src/lib/itemIcons.ts`, `public/data/poe2-skilltree.json`, `public/assets/`.
- **Backend Rust (`src-tauri/src/`):** `lib.rs` (setup, bandeja, atalhos, comandos), `item_capture.rs` (captura de item sob o cursor), `client_log.rs` (watcher do `Client.txt`), `ggg_oauth.rs` + `secure_store.rs` (OAuth2 e keyring), `pob_local.rs`, `currency_exchange.rs`, `builds_browser.rs`, `analytics.rs`, `observability.rs`.
