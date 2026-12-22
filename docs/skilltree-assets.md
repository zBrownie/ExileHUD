# Extração de Assets da Árvore de Habilidades (PoE 2)

Este documento descreve como os ícones da árvore de habilidades passivas são extraídos diretamente da instalação local do **Path of Exile 2**, convertidos em spritesheet `.webp` e renderizados no [SkillTreeModal.tsx](../src/components/SkillTreeModal.tsx).

---

## Visão Geral da Arquitetura

Na instalação Steam do Path of Exile 2, as texturas não ficam soltas em formato `.png`/`.dds` na pasta `Art\`. Elas ficam empacotadas em arquivos `Bundles2\*.bundle.bin` comprimidos com **Oodle**, indexados por `Bundles2\_.index.bin`.

O utilitário Rust em [scripts/poe2-extractor](../scripts/poe2-extractor/src/main.rs) faz todo o pipeline em memória sem depender de DLLs externas (`oo2core_*.dll`) ou ferramentas externas de conversão:

1. **Leitura do índice (`Bundles2\_.index.bin`):** descomprime o índice via `oozextract` e mapeia hashes de caminho (`MurmurHash64A`, seed `0x1337b33f`, lowercase) para `(bundle_index, offset, size)`.
2. **Mapeamento de IDs (`data/balance/passiveskills.datc64`):** lê a tabela binária `.datc64` do jogo para associar o ID numérico da árvore (`u16` no offset `48` da linha) ao caminho da textura do ícone (`u64` no offset `8`, apontando para string UTF-16LE na seção de dados variáveis após o separador `0xBB` × 8).
3. **Cruzamento com a árvore (`public/data/poe2-skilltree.json`):** coleta todos os `skill` IDs presentes em `nodes` e `skillOverrides`.
4. **Decodificação e empacotamento:** extrai apenas os `.bundle.bin` necessários (com cache em memória), decodifica os `.dds` com `image_dds`, redimensiona cada ícone para `64×64` (`Lanczos3`) e gera um único spritesheet WebP + manifesto JSON.

---

## Arquivos Gerados

```text
public/assets/skilltree/
├── icons-map.json          # Manifesto { sprite, tileSize, cols, count, icons: { skillId: index } }
└── sprites/
    └── passives.webp       # Spritesheet em grade (64×64 por célula)
```

- **Formato do `icons-map.json`:** cada chave em `icons` é o `skill` ID (string) mapeado para o índice inteiro da célula no spritesheet. A posição de recorte no `<canvas>` é calculada como:
  - `sx = (index % cols) * tileSize`
  - `sy = Math.floor(index / cols) * tileSize`

---

## Como Re-executar (ex.: após um patch do PoE 2)

### 1. Compilar o extrator (se ainda não estiver compilado)

Requer Rust (`cargo`) e Visual Studio Build Tools (C++):

```powershell
cargo build --release --manifest-path scripts/poe2-extractor/Cargo.toml
```

*(A pasta `scripts/poe2-extractor/target` já está listada no [`.gitignore`](../.gitignore).)*

### 2. Extrair e atualizar os assets

```powershell
.\scripts\poe2-extractor\target\release\poe2-extractor.exe "C:\Program Files (x86)\Steam\steamapps\common\Path of Exile 2" extract-skilltree public/data/poe2-skilltree.json public/assets/skilltree
```

### Outros modos úteis do extrator

- **Listar caminhos no índice do jogo** (filtrando por substring):
  ```powershell
  .\scripts\poe2-extractor\target\release\poe2-extractor.exe "C:\Program Files (x86)\Steam\steamapps\common\Path of Exile 2" list skillicons/passives
  ```
- **Extrair um arquivo específico** de dentro dos bundles:
  ```powershell
  .\scripts\poe2-extractor\target\release\poe2-extractor.exe "C:\Program Files (x86)\Steam\steamapps\common\Path of Exile 2" extract-one "data/balance/passiveskills.datc64" ".\passiveskills.datc64"
  ```

---

## Integração no Frontend

Em [SkillTreeModal.tsx](../src/components/SkillTreeModal.tsx):

- O componente faz `fetch('/assets/skilltree/icons-map.json')` e carrega `passives.webp` via `createImageBitmap()` em paralelo ao [poe2-skilltree.json](../public/data/poe2-skilltree.json).
- Durante a renderização de cada nó no `<canvas>`, `resolveNodeForClass()` resolve `skill` (incluindo `overridePairs` de classe e ascendência).
- Se o ícone existir no manifesto e o `ImageBitmap` já estiver carregado, o ícone é desenhado recortado (`ctx.clip()`) dentro do formato do nó (círculo ou losango); caso contrário, o `<canvas>` mantém o preenchimento geométrico padrão como fallback.

---

## Observações de Manutenção

- Se um grande patch do Path of Exile 2 alterar o layout de colunas de `passiveskills.datc64`, os offsets `48` (`PassiveSkillGraphId`) e `8` (`Icon`) em `parse_passiveskills_datc64` dentro de [scripts/poe2-extractor/src/main.rs](../scripts/poe2-extractor/src/main.rs) precisarão ser conferidos.
- Após atualizar `public/data/poe2-skilltree.json`, execute novamente o comando `extract-skilltree` para incluir novos nós e ícones no spritesheet.

---

## Extração de Imagens de Itens (`extract-items`)

O mesmo extrator ([scripts/poe2-extractor/src/main.rs](../scripts/poe2-extractor/src/main.rs)) também extrai os ícones 2D dos itens (`art/2ditems/**/*.dds`) e os vincula ao nome de cada item (itens base, moedas e únicos).

### Tabelas `.datc64` utilizadas

- **`data/balance/itemvisualidentity.datc64`**: caminho do arquivo `.dds` (`u64` no offset `8`).
- **`data/balance/baseitemtypes.datc64`**: nome do item base (`u64` no offset `32`) e chave estrangeira `ItemVisualIdentityKey` (`u64` no offset `124`).
- **`data/balance/words.datc64`** + **`data/balance/uniquestashlayout.datc64`**: vincula `WordsKey` (`u64` no offset `0`, apontando para o nome no offset `4` de `words`) à chave `ItemVisualIdentityKey` (`u64` no offset `16`) para itens únicos.

### Arquivos Gerados

```text
public/assets/items/
├── items-map.json          # Manifesto { baseUrl, count, items: { "Nome do Item": "caminho.webp" } }
└── images/
    └── ...                 # Texturas individuais em .webp preservando a proporção original de cada item
```

### Como Re-executar (`extract-items`)

```powershell
.\scripts\poe2-extractor\target\release\poe2-extractor.exe "C:\Program Files (x86)\Steam\steamapps\common\Path of Exile 2" extract-items public/assets/items
```

- Arquivos `.webp` já existentes em `public/assets/items/images/` são reutilizados para acelerar re-execuções (para forçar regeração completa, remova `public/assets/items/images/` antes de rodar).
