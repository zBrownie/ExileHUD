use std::fs;
use std::path::PathBuf;

const ENV_KEYS: &[&str] = &["POETIPS_SUPABASE_URL", "POETIPS_SUPABASE_ANON_KEY"];

fn load_dev_env() {
    let Ok(manifest_dir) = std::env::var("CARGO_MANIFEST_DIR") else {
        return;
    };
    let env_path = PathBuf::from(manifest_dir).join("..").join(".env.local");
    println!("cargo:rerun-if-changed={}", env_path.display());

    let Ok(contents) = fs::read_to_string(&env_path) else {
        return;
    };

    for raw_line in contents.lines() {
        let line = raw_line.trim();
        if line.is_empty() || line.starts_with('#') {
            continue;
        }
        let Some((raw_key, raw_val)) = line.split_once('=') else {
            continue;
        };
        let key = raw_key.trim();
        if !ENV_KEYS.contains(&key) || std::env::var_os(key).is_some() {
            continue;
        }
        let val = raw_val
            .trim()
            .trim_matches(|c| c == '"' || c == '\'')
            .trim();
        if !val.is_empty() {
            println!("cargo:rustc-env={key}={val}");
        }
    }
}

fn main() {
    load_dev_env();
    tauri_build::build()
}
