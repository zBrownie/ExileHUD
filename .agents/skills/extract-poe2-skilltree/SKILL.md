---
name: extract-poe2-skilltree
description: >-
  Extracts Path of Exile 2 passive skill tree icons from a local PoE 2
  installation into public/assets/skilltree/ as a WebP spritesheet and
  icons-map.json. Use when the user asks to extract, update, or regenerate
  PoE 2 skill tree icons/assets (for example, after a game patch or skilltree
  JSON update).
---

# Extract PoE 2 Skill Tree Assets

Extracts passive skill icons directly from `Bundles2\_.index.bin` and
`data/balance/passiveskills.datc64` in the local Path of Exile 2 installation,
producing `public/assets/skilltree/sprites/passives.webp` and
`public/assets/skilltree/icons-map.json`.

For architecture details and `.datc64` offset notes, see
[docs/skilltree-assets.md](../../../docs/skilltree-assets.md).

## Steps

1. **Verify the PoE 2 installation path**
   - Default path: `C:\Program Files (x86)\Steam\steamapps\common\Path of Exile 2`
   - Confirm `Bundles2\_.index.bin` exists in that folder. If not, ask the user for their PoE 2 installation path.

2. **Ensure the Rust extractor binary is built**
   - Check if `scripts/poe2-extractor/target/release/poe2-extractor.exe` exists.
   - If missing (or if `scripts/poe2-extractor/src/main.rs` was modified), build it:
     ```powershell
     cargo build --release --manifest-path scripts/poe2-extractor/Cargo.toml
     ```
   - Note: On Windows, `cargo build` may require running outside the sandbox so `link.exe` (MSVC Build Tools) and Cargo registry are accessible.

3. **Run the skill tree extraction**
   ```powershell
   .\scripts\poe2-extractor\target\release\poe2-extractor.exe "C:\Program Files (x86)\Steam\steamapps\common\Path of Exile 2" extract-skilltree public/data/poe2-skilltree.json public/assets/skilltree
   ```

4. **Validate the generated assets**
   - Confirm stdout reports `0 failed/missing` (or investigate any missing icons) and saved both:
     - `public/assets/skilltree/sprites/passives.webp`
     - `public/assets/skilltree/icons-map.json`
   - Run `pnpm run build` to verify the frontend compiles cleanly with the updated assets.
