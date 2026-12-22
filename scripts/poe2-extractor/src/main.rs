use byteorder::{LittleEndian, ReadBytesExt};
use image::{imageops, GenericImage, RgbaImage};
use std::cmp;
use std::collections::{BTreeMap, BTreeSet, HashMap};
use std::fs;
use std::io::Cursor;
use std::path::Path;

fn murmurhash64a(data: &[u8], seed: u64) -> u64 {
    const M: u64 = 0xc6a4a7935bd1e995;
    const R: u32 = 47;

    let len = data.len();
    let mut h: u64 = seed ^ (len as u64).wrapping_mul(M);

    let nblocks = len / 8;
    for i in 0..nblocks {
        let mut k = u64::from_le_bytes(data[i * 8..(i + 1) * 8].try_into().unwrap());
        k = k.wrapping_mul(M);
        k ^= k >> R;
        k = k.wrapping_mul(M);

        h ^= k;
        h = h.wrapping_mul(M);
    }

    let tail = &data[nblocks * 8..];
    let remaining = len & 7;

    if remaining >= 7 {
        h ^= (tail[6] as u64) << 48;
    }
    if remaining >= 6 {
        h ^= (tail[5] as u64) << 40;
    }
    if remaining >= 5 {
        h ^= (tail[4] as u64) << 32;
    }
    if remaining >= 4 {
        h ^= (tail[3] as u64) << 24;
    }
    if remaining >= 3 {
        h ^= (tail[2] as u64) << 16;
    }
    if remaining >= 2 {
        h ^= (tail[1] as u64) << 8;
    }
    if remaining >= 1 {
        h ^= tail[0] as u64;
        h = h.wrapping_mul(M);
    }

    h ^= h >> R;
    h = h.wrapping_mul(M);
    h ^= h >> R;
    h
}

fn filepath_hash(path: &str) -> u64 {
    murmurhash64a(path.to_lowercase().as_bytes(), 0x1337b33f)
}

fn unpack_bundle(src: &[u8]) -> Result<Vec<u8>, String> {
    let mut c = Cursor::new(src);
    let _total_uncompressed = c.read_u32::<LittleEndian>().map_err(|e| e.to_string())?;
    let _total_compressed = c.read_u32::<LittleEndian>().map_err(|e| e.to_string())?;
    let _head_size = c.read_u32::<LittleEndian>().map_err(|e| e.to_string())?;

    let _encoding = c.read_u32::<LittleEndian>().map_err(|e| e.to_string())?;
    let _unk1 = c.read_u32::<LittleEndian>().map_err(|e| e.to_string())?;
    let uncompressed_size = c.read_u64::<LittleEndian>().map_err(|e| e.to_string())?;
    let _compressed_size = c.read_u64::<LittleEndian>().map_err(|e| e.to_string())?;
    let chunk_count = c.read_u32::<LittleEndian>().map_err(|e| e.to_string())?;
    let chunk_unpacked_size = c.read_u32::<LittleEndian>().map_err(|e| e.to_string())? as u64;
    let _ = c.read_u32::<LittleEndian>().map_err(|e| e.to_string())?;
    let _ = c.read_u32::<LittleEndian>().map_err(|e| e.to_string())?;
    let _ = c.read_u32::<LittleEndian>().map_err(|e| e.to_string())?;
    let _ = c.read_u32::<LittleEndian>().map_err(|e| e.to_string())?;

    let mut chunk_sizes = Vec::with_capacity(chunk_count as usize);
    for _ in 0..chunk_count {
        chunk_sizes.push(c.read_u32::<LittleEndian>().map_err(|e| e.to_string())? as usize);
    }

    let mut chunk_offset = c.position() as usize;
    let mut bytes_to_read = uncompressed_size;
    let mut out = Vec::with_capacity(uncompressed_size as usize);
    let mut extractor = oozextract::Extractor::new();

    for &csize in &chunk_sizes {
        let chunk_src = &src[chunk_offset..chunk_offset + csize];
        let dst_size = cmp::min(bytes_to_read, chunk_unpacked_size) as usize;
        let mut chunk_dst = vec![0u8; dst_size];
        extractor
            .read_from_slice(chunk_src, &mut chunk_dst)
            .map_err(|e| format!("oozextract error: {:?}", e))?;
        out.extend_from_slice(&chunk_dst);
        if bytes_to_read > chunk_unpacked_size {
            bytes_to_read -= chunk_unpacked_size;
        }
        chunk_offset += csize;
    }

    Ok(out)
}

struct BundledFile {
    bundle_index: u32,
    offset: u32,
    size: u32,
}

struct BundleInfo {
    name: String,
    _uncompressed_size: u32,
}

fn read_utf8(c: &mut Cursor<&[u8]>) -> String {
    let mut raw = Vec::new();
    while let Ok(b) = c.read_u8() {
        if b == 0 {
            break;
        }
        raw.push(b);
    }
    String::from_utf8_lossy(&raw).to_string()
}

fn build_paths(bytes: &[u8]) -> Vec<String> {
    let mut c = Cursor::new(bytes);
    let mut generation_phase = false;
    let mut table = Vec::new();
    let mut files = Vec::new();

    while c.position() + 4 <= bytes.len() as u64 {
        let index = c.read_u32::<LittleEndian>().unwrap() as usize;
        if index == 0 {
            generation_phase = !generation_phase;
            if generation_phase {
                table.clear();
            }
        } else {
            let mut text = read_utf8(&mut c);
            if index <= table.len() {
                text = format!("{}{}", table[index - 1], text);
            }
            if generation_phase {
                table.push(text);
            } else {
                files.push(text);
            }
        }
    }
    files
}

fn read_bundled_file(
    poe_dir: &Path,
    bundles: &[BundleInfo],
    files: &HashMap<u64, BundledFile>,
    cache: &mut HashMap<u32, Vec<u8>>,
    path: &str,
) -> Option<Vec<u8>> {
    let hash = filepath_hash(path);
    let entry = files.get(&hash)?;
    if !cache.contains_key(&entry.bundle_index) {
        let bundle_name = &bundles[entry.bundle_index as usize].name;
        let bundle_path = poe_dir
            .join("Bundles2")
            .join(format!("{}.bundle.bin", bundle_name));
        let bundle_raw = fs::read(&bundle_path).ok()?;
        let bundle_data = unpack_bundle(&bundle_raw).ok()?;
        cache.insert(entry.bundle_index, bundle_data);
    }
    let bundle_data = cache.get(&entry.bundle_index)?;
    let start = entry.offset as usize;
    let end = start + entry.size as usize;
    if end > bundle_data.len() {
        return None;
    }
    Some(bundle_data[start..end].to_vec())
}

fn read_utf16_vdata(vdata: &[u8], off: usize) -> String {
    if off < 8 || off + 1 >= vdata.len() {
        return String::new();
    }
    let mut units = Vec::new();
    let mut i = off;
    while i + 1 < vdata.len() {
        let u = u16::from_le_bytes([vdata[i], vdata[i + 1]]);
        if u == 0 {
            break;
        }
        units.push(u);
        i += 2;
    }
    String::from_utf16_lossy(&units)
}

fn parse_passiveskills_datc64(dat: &[u8]) -> HashMap<u16, String> {
    let row_count = u32::from_le_bytes(dat[0..4].try_into().unwrap()) as usize;
    let sep = dat[4..]
        .windows(8)
        .position(|w| w == [0xBB; 8])
        .expect("Missing 0xBB separator in passiveskills.datc64")
        + 4;
    let row_size = (sep - 4) / row_count;
    let vdata = &dat[sep..];

    let mut map = HashMap::new();
    for r in 0..row_count {
        let row = &dat[4 + r * row_size..4 + (r + 1) * row_size];
        let gid = u16::from_le_bytes(row[48..50].try_into().unwrap());
        let icon_off = u64::from_le_bytes(row[8..16].try_into().unwrap()) as usize;
        if gid != 0 {
            let icon = read_utf16_vdata(vdata, icon_off);
            if !icon.is_empty() {
                map.insert(gid, icon);
            }
        }
    }
    map
}

struct DatTable<'a> {
    data: &'a [u8],
    row_count: usize,
    row_size: usize,
    vdata: &'a [u8],
}

impl<'a> DatTable<'a> {
    fn parse(data: &'a [u8], label: &str) -> Self {
        let row_count = u32::from_le_bytes(data[0..4].try_into().unwrap()) as usize;
        let sep = data[4..]
            .windows(8)
            .position(|w| w == [0xBB; 8])
            .unwrap_or_else(|| panic!("Missing 0xBB separator in {}", label))
            + 4;
        let row_size = if row_count > 0 { (sep - 4) / row_count } else { 0 };
        let vdata = &data[sep..];
        Self {
            data,
            row_count,
            row_size,
            vdata,
        }
    }

    fn row(&self, idx: usize) -> &[u8] {
        let start = 4 + idx * self.row_size;
        &self.data[start..start + self.row_size]
    }

    fn u64_at(&self, row_idx: usize, offset: usize) -> u64 {
        let r = self.row(row_idx);
        u64::from_le_bytes(r[offset..offset + 8].try_into().unwrap())
    }

    fn str_at(&self, row_idx: usize, offset: usize) -> String {
        let voff = self.u64_at(row_idx, offset) as usize;
        read_utf16_vdata(self.vdata, voff)
    }

    fn u64_array_at(&self, row_idx: usize, offset: usize) -> Vec<u64> {
        let count = self.u64_at(row_idx, offset) as usize;
        let voff = self.u64_at(row_idx, offset + 8) as usize;
        if count == 0 || count > 64 || voff < 8 || voff + count * 8 > self.vdata.length_compat() {
            return Vec::new();
        }
        let mut out = Vec::with_capacity(count);
        for i in 0..count {
            let start = voff + i * 8;
            out.push(u64::from_le_bytes(
                self.vdata[start..start + 8].try_into().unwrap(),
            ));
        }
        out
    }
}

trait SliceLenCompat {
    fn length_compat(&self) -> usize;
}
impl SliceLenCompat for [u8] {
    fn length_compat(&self) -> usize {
        self.len()
    }
}

fn clean_poe_markup(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    let mut chars = input.chars().peekable();
    while let Some(ch) = chars.next() {
        if ch == '[' {
            let mut inner = String::new();
            let mut closed = false;
            for c in chars.by_ref() {
                if c == ']' {
                    closed = true;
                    break;
                }
                inner.push(c);
            }
            if closed {
                if let Some((_, display)) = inner.split_once('|') {
                    out.push_str(display);
                } else {
                    out.push_str(&inner);
                }
            } else {
                out.push('[');
                out.push_str(&inner);
            }
        } else {
            out.push(ch);
        }
    }
    out
}

fn main() {
    let poe_dir = std::env::args()
        .nth(1)
        .unwrap_or_else(|| r"C:\Program Files (x86)\Steam\steamapps\common\Path of Exile 2".to_string());
    let mode = std::env::args().nth(2).unwrap_or_else(|| "list".to_string());
    let poe_path = Path::new(&poe_dir);

    let index_path = poe_path.join("Bundles2").join("_.index.bin");
    println!("Reading index: {}", index_path.display());
    let index_raw = fs::read(&index_path).expect("Failed to read _.index.bin");
    let index_data = unpack_bundle(&index_raw).expect("Failed to unpack _.index.bin");

    let mut c = Cursor::new(index_data.as_slice());
    let bundle_count = c.read_u32::<LittleEndian>().unwrap();
    let mut bundles = Vec::with_capacity(bundle_count as usize);
    for _ in 0..bundle_count {
        let name_len = c.read_u32::<LittleEndian>().unwrap() as usize;
        let mut name_bytes = vec![0u8; name_len];
        std::io::Read::read_exact(&mut c, &mut name_bytes).unwrap();
        let uncompressed_size = c.read_u32::<LittleEndian>().unwrap();
        bundles.push(BundleInfo {
            name: String::from_utf8_lossy(&name_bytes).to_string(),
            _uncompressed_size: uncompressed_size,
        });
    }

    let file_count = c.read_u32::<LittleEndian>().unwrap();
    let mut files = HashMap::with_capacity(file_count as usize);
    for _ in 0..file_count {
        let hash = c.read_u64::<LittleEndian>().unwrap();
        let bundle_index = c.read_u32::<LittleEndian>().unwrap();
        let offset = c.read_u32::<LittleEndian>().unwrap();
        let size = c.read_u32::<LittleEndian>().unwrap();
        files.insert(
            hash,
            BundledFile {
                bundle_index,
                offset,
                size,
            },
        );
    }

    let mut cache: HashMap<u32, Vec<u8>> = HashMap::new();

    if mode == "list" {
        let path_rep_count = c.read_u32::<LittleEndian>().unwrap();
        c.set_position(c.position() + 20 * path_rep_count as u64);
        let path_data_raw = &index_data[c.position() as usize..];
        let path_data = unpack_bundle(path_data_raw).expect("Failed to unpack path_data");
        let all_paths = build_paths(&path_data);
        let filter = std::env::args()
            .nth(3)
            .unwrap_or_else(|| "skill".to_string())
            .to_lowercase();
        let mut count = 0;
        for p in &all_paths {
            if p.to_lowercase().contains(&filter) {
                println!("{}", p);
                count += 1;
                if count >= 60 {
                    println!("... (truncated at 60)");
                    break;
                }
            }
        }
    } else if mode == "extract-one" {
        let target = std::env::args().nth(3).expect("missing file path");
        let out_path = std::env::args().nth(4).expect("missing out path");
        let bytes = read_bundled_file(poe_path, &bundles, &files, &mut cache, &target)
            .unwrap_or_else(|| panic!("File not found: {}", target));
        if let Some(parent) = Path::new(&out_path).parent() {
            fs::create_dir_all(parent).unwrap();
        }
        fs::write(&out_path, &bytes).unwrap();
        println!("Extracted {} ({} bytes) -> {}", target, bytes.len(), out_path);
    } else if mode == "extract-skilltree" {
        let tree_json_path = std::env::args()
            .nth(3)
            .unwrap_or_else(|| "public/data/poe2-skilltree.json".to_string());
        let out_dir = std::env::args()
            .nth(4)
            .unwrap_or_else(|| "public/assets/skilltree".to_string());

        println!("Extracting data/balance/passiveskills.datc64...");
        let dat_bytes = read_bundled_file(
            poe_path,
            &bundles,
            &files,
            &mut cache,
            "data/balance/passiveskills.datc64",
        )
        .expect("passiveskills.datc64 not found");
        let gid_to_icon = parse_passiveskills_datc64(&dat_bytes);
        println!("Parsed {} passive skill entries from datc64", gid_to_icon.len());

        let tree_raw = fs::read_to_string(&tree_json_path).expect("Failed to read skilltree JSON");
        let tree_val: serde_json::Value =
            serde_json::from_str(&tree_raw).expect("Invalid skilltree JSON");

        let mut needed_skills = BTreeSet::new();
        if let Some(nodes) = tree_val.get("nodes").and_then(|v| v.as_object()) {
            for n in nodes.values() {
                if let Some(s) = n.get("skill").and_then(|v| v.as_u64()) {
                    needed_skills.insert(s as u16);
                }
            }
        }
        if let Some(overrides) = tree_val.get("skillOverrides").and_then(|v| v.as_object()) {
            for o in overrides.values() {
                if let Some(s) = o.get("skill").and_then(|v| v.as_u64()) {
                    needed_skills.insert(s as u16);
                }
            }
        }

        let mut unique_icon_paths = BTreeSet::new();
        let mut skill_to_icon_path: BTreeMap<u16, String> = BTreeMap::new();
        for s in needed_skills {
            if let Some(icon) = gid_to_icon.get(&s) {
                let norm = icon.replace('\\', "/").to_lowercase();
                unique_icon_paths.insert(norm.clone());
                skill_to_icon_path.insert(s, norm);
            }
        }
        println!(
            "Matched {} skills -> {} unique DDS icons",
            skill_to_icon_path.len(),
            unique_icon_paths.len()
        );

        let tile_size: u32 = 64;
        let mut decoded_icons: Vec<(String, RgbaImage)> = Vec::new();
        let mut failed = 0usize;

        for icon_path in &unique_icon_paths {
            let Some(dds_bytes) =
                read_bundled_file(poe_path, &bundles, &files, &mut cache, icon_path)
            else {
                failed += 1;
                continue;
            };
            let Ok(dds) = image_dds::ddsfile::Dds::read(&mut Cursor::new(&dds_bytes)) else {
                failed += 1;
                continue;
            };
            let Ok(rgba) = image_dds::image_from_dds(&dds, 0) else {
                failed += 1;
                continue;
            };
            let resized = if rgba.width() == tile_size && rgba.height() == tile_size {
                rgba
            } else {
                imageops::resize(&rgba, tile_size, tile_size, imageops::FilterType::Lanczos3)
            };
            decoded_icons.push((icon_path.clone(), resized));
        }
        println!(
            "Decoded {} icons ({} failed/missing), cached {} bundles",
            decoded_icons.len(),
            failed,
            cache.len()
        );

        let count = decoded_icons.len() as u32;
        let cols = (count as f64).sqrt().ceil() as u32;
        let rows = (count + cols - 1) / cols;
        let mut sheet = RgbaImage::new(cols * tile_size, rows * tile_size);

        let mut path_to_idx: HashMap<String, usize> = HashMap::new();
        for (idx, (path, img)) in decoded_icons.into_iter().enumerate() {
            let cx = (idx as u32 % cols) * tile_size;
            let cy = (idx as u32 / cols) * tile_size;
            sheet.copy_from(&img, cx, cy).unwrap();
            path_to_idx.insert(path, idx);
        }

        let sprites_dir = Path::new(&out_dir).join("sprites");
        fs::create_dir_all(&sprites_dir).unwrap();
        let sprite_file = sprites_dir.join("passives.webp");
        sheet
            .save_with_format(&sprite_file, image::ImageFormat::WebP)
            .expect("Failed to save passives.webp");
        println!(
            "Saved spritesheet {} ({}x{})",
            sprite_file.display(),
            sheet.width(),
            sheet.height()
        );

        let mut skill_map = serde_json::Map::new();
        for (skill_id, path) in skill_to_icon_path {
            if let Some(&idx) = path_to_idx.get(&path) {
                skill_map.insert(skill_id.to_string(), serde_json::json!(idx));
            }
        }

        let manifest = serde_json::json!({
            "sprite": "/assets/skilltree/sprites/passives.webp",
            "tileSize": tile_size,
            "cols": cols,
            "count": count,
            "icons": skill_map
        });
        let manifest_path = Path::new(&out_dir).join("icons-map.json");
        fs::write(
            &manifest_path,
            serde_json::to_string(&manifest).unwrap(),
        )
        .expect("Failed to write icons-map.json");
        println!("Saved manifest {}", manifest_path.display());
    } else if mode == "extract-items" {
        let out_dir = std::env::args()
            .nth(3)
            .unwrap_or_else(|| "public/assets/items".to_string());

        println!("Extracting item .datc64 tables...");
        let iv_bytes = read_bundled_file(
            poe_path,
            &bundles,
            &files,
            &mut cache,
            "data/balance/itemvisualidentity.datc64",
        )
        .expect("itemvisualidentity.datc64 not found");
        let bt_bytes = read_bundled_file(
            poe_path,
            &bundles,
            &files,
            &mut cache,
            "data/balance/baseitemtypes.datc64",
        )
        .expect("baseitemtypes.datc64 not found");
        let w_bytes = read_bundled_file(
            poe_path,
            &bundles,
            &files,
            &mut cache,
            "data/balance/words.datc64",
        )
        .expect("words.datc64 not found");
        let us_bytes = read_bundled_file(
            poe_path,
            &bundles,
            &files,
            &mut cache,
            "data/balance/uniquestashlayout.datc64",
        )
        .expect("uniquestashlayout.datc64 not found");

        let iv = DatTable::parse(&iv_bytes, "itemvisualidentity");
        let bt = DatTable::parse(&bt_bytes, "baseitemtypes");
        let words = DatTable::parse(&w_bytes, "words");
        let us = DatTable::parse(&us_bytes, "uniquestashlayout");

        let mut name_to_dds: BTreeMap<String, String> = BTreeMap::new();

        // 1. Base item types: Name @32, ItemVisualIdentityKey @124
        for r in 0..bt.row_count {
            let name = bt.str_at(r, 32);
            let iv_idx = bt.u64_at(r, 124) as usize;
            if !name.is_empty() && iv_idx < iv.row_count {
                let dds = iv.str_at(iv_idx, 8).replace('\\', "/").to_lowercase();
                if dds.starts_with("art/2ditems/") && dds.ends_with(".dds") {
                    name_to_dds.entry(name).or_insert(dds);
                }
            }
        }

        // 2. Unique items: WordsKey @0, ItemVisualIdentityKey @16
        for r in 0..us.row_count {
            let w_idx = us.u64_at(r, 0) as usize;
            let iv_idx = us.u64_at(r, 16) as usize;
            if w_idx < words.row_count && iv_idx < iv.row_count {
                let name = words.str_at(w_idx, 4);
                let dds = iv.str_at(iv_idx, 8).replace('\\', "/").to_lowercase();
                if !name.is_empty() && dds.starts_with("art/2ditems/") && dds.ends_with(".dds") {
                    name_to_dds.insert(name, dds);
                }
            }
        }

        let unique_dds: BTreeSet<String> = name_to_dds.values().cloned().collect();
        println!(
            "Mapped {} item names -> {} unique 2DItem DDS textures",
            name_to_dds.len(),
            unique_dds.len()
        );

        let images_dir = Path::new(&out_dir).join("images");
        let mut dds_to_rel: HashMap<String, String> = HashMap::new();
        let mut saved = 0usize;
        let mut failed = 0usize;

        for dds_path in &unique_dds {
            let rel_webp = dds_path
                .trim_start_matches("art/2ditems/")
                .trim_end_matches(".dds")
                .to_string()
                + ".webp";
            let out_file = images_dir.join(&rel_webp);
            if out_file.exists() {
                dds_to_rel.insert(dds_path.clone(), rel_webp);
                saved += 1;
                continue;
            }
            let Some(dds_bytes) =
                read_bundled_file(poe_path, &bundles, &files, &mut cache, dds_path)
            else {
                failed += 1;
                continue;
            };
            let Ok(dds) = image_dds::ddsfile::Dds::read(&mut Cursor::new(&dds_bytes)) else {
                failed += 1;
                continue;
            };
            let Ok(rgba) = image_dds::image_from_dds(&dds, 0) else {
                failed += 1;
                continue;
            };
            if let Some(parent) = out_file.parent() {
                fs::create_dir_all(parent).unwrap();
            }
            if rgba
                .save_with_format(&out_file, image::ImageFormat::WebP)
                .is_ok()
            {
                dds_to_rel.insert(dds_path.clone(), rel_webp);
                saved += 1;
            } else {
                failed += 1;
            }
        }

        println!(
            "Saved {} item WebP images ({} failed/missing), cached {} bundles",
            saved,
            failed,
            cache.len()
        );

        let mut items_map = serde_json::Map::new();
        for (name, dds_path) in name_to_dds {
            if let Some(rel) = dds_to_rel.get(&dds_path) {
                items_map.insert(name, serde_json::json!(rel));
            }
        }

        let manifest = serde_json::json!({
            "baseUrl": "/assets/items/images/",
            "count": items_map.len(),
            "items": items_map
        });
        fs::create_dir_all(&out_dir).unwrap();
        let manifest_path = Path::new(&out_dir).join("items-map.json");
        fs::write(&manifest_path, serde_json::to_string(&manifest).unwrap())
            .expect("Failed to write items-map.json");
        println!("Saved manifest {} ({} items)", manifest_path.display(), items_map.len());
    } else if mode == "extract-gems" {
        let out_file = std::env::args()
            .nth(3)
            .unwrap_or_else(|| "public/data/poe2-gems.json".to_string());

        println!("Extracting gem .datc64 tables...");
        let sg_bytes = read_bundled_file(
            poe_path,
            &bundles,
            &files,
            &mut cache,
            "data/balance/skillgems.datc64",
        )
        .expect("skillgems.datc64 not found");
        let bt_bytes = read_bundled_file(
            poe_path,
            &bundles,
            &files,
            &mut cache,
            "data/balance/baseitemtypes.datc64",
        )
        .expect("baseitemtypes.datc64 not found");
        let ge_bytes = read_bundled_file(
            poe_path,
            &bundles,
            &files,
            &mut cache,
            "data/balance/gemeffects.datc64",
        )
        .expect("gemeffects.datc64 not found");
        let gt_bytes = read_bundled_file(
            poe_path,
            &bundles,
            &files,
            &mut cache,
            "data/balance/gemtags.datc64",
        )
        .expect("gemtags.datc64 not found");
        let as_bytes = read_bundled_file(
            poe_path,
            &bundles,
            &files,
            &mut cache,
            "data/balance/activeskills.datc64",
        )
        .expect("activeskills.datc64 not found");

        let sg = DatTable::parse(&sg_bytes, "skillgems");
        let bt = DatTable::parse(&bt_bytes, "baseitemtypes");
        let ge = DatTable::parse(&ge_bytes, "gemeffects");
        let gt = DatTable::parse(&gt_bytes, "gemtags");
        let active = DatTable::parse(&as_bytes, "activeskills");

        let mut active_desc_by_name: HashMap<String, String> = HashMap::new();
        for r in 0..active.row_count {
            let name = active.str_at(r, 8);
            let desc = clean_poe_markup(&active.str_at(r, 16));
            if !name.is_empty() && !desc.is_empty() {
                active_desc_by_name.entry(name).or_insert(desc);
            }
        }

        let mut gems_map = serde_json::Map::new();
        for r in 0..sg.row_count {
            let bt_idx = sg.u64_at(r, 0) as usize;
            if bt_idx >= bt.row_count {
                continue;
            }
            let bt_id = bt.str_at(bt_idx, 0);
            let name = bt.str_at(bt_idx, 32);
            if name.is_empty() {
                continue;
            }

            let is_support = bt_id.contains("SupportGem");
            let ge_keys = sg.u64_array_at(r, 140);
            let mut ge_id = String::new();
            let mut support_desc = String::new();
            let mut tags: Vec<String> = Vec::new();

            if let Some(&first_ge) = ge_keys.first() {
                let ge_idx = first_ge as usize;
                if ge_idx < ge.row_count {
                    ge_id = ge.str_at(ge_idx, 0);
                    support_desc = clean_poe_markup(&ge.str_at(ge_idx, 32));
                    for tag_key in ge.u64_array_at(ge_idx, 48) {
                        let t_idx = tag_key as usize;
                        if t_idx < gt.row_count {
                            let tag_display = clean_poe_markup(&gt.str_at(t_idx, 8));
                            let tag_fallback = gt.str_at(t_idx, 0);
                            let tag = if !tag_display.is_empty() {
                                tag_display
                            } else {
                                tag_fallback
                            };
                            if !tag.is_empty() && !tags.contains(&tag) {
                                tags.push(tag);
                            }
                        }
                    }
                }
            }

            let description = if is_support {
                support_desc
            } else {
                active_desc_by_name
                    .get(&name)
                    .cloned()
                    .filter(|s| !s.is_empty())
                    .unwrap_or(support_desc)
            };

            gems_map.insert(
                name,
                serde_json::json!({
                    "id": ge_id,
                    "isSupport": is_support,
                    "description": description,
                    "tags": tags
                }),
            );
        }

        let out_path = Path::new(&out_file);
        if let Some(parent) = out_path.parent() {
            fs::create_dir_all(parent).unwrap();
        }
        let payload = serde_json::json!({
            "count": gems_map.len(),
            "gems": gems_map
        });
        fs::write(out_path, serde_json::to_string(&payload).unwrap())
            .expect("Failed to write poe2-gems.json");
        println!(
            "Saved gem catalog {} ({} gems)",
            out_path.display(),
            gems_map.len()
        );
    }
}
