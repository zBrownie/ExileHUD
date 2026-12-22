use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};

const MAX_POB_XML_BYTES: u64 = 10 * 1024 * 1024;

#[derive(Debug, Serialize)]
pub struct LocalPobBuildInfo {
    pub name: String,
    pub path: String,
}

fn find_pob2_builds_dir() -> Option<PathBuf> {
    let mut candidates = Vec::new();

    if let Ok(user_profile) = std::env::var("USERPROFILE") {
        let base = PathBuf::from(user_profile);
        candidates.push(base.join("Documents").join("Path of Building (PoE2)").join("Builds"));
        candidates.push(
            base.join("OneDrive")
                .join("Documentos")
                .join("Path of Building (PoE2)")
                .join("Builds"),
        );
        candidates.push(base.join("Documents").join("Path of Building").join("Builds"));
    }

    if let Ok(home) = std::env::var("HOME") {
        let base = PathBuf::from(home);
        candidates.push(
            base.join(".local")
                .join("share")
                .join("Path of Building (PoE2)")
                .join("Builds"),
        );
        candidates.push(
            base.join("Library")
                .join("Application Support")
                .join("Path of Building (PoE2)")
                .join("Builds"),
        );
        candidates.push(base.join("Documents").join("Path of Building (PoE2)").join("Builds"));
        candidates.push(base.join("Documents").join("Path of Building").join("Builds"));
    }

    candidates.into_iter().find(|p| p.exists() && p.is_dir())
}

fn validate_pob_build_path(base_dir: &Path, requested: &Path) -> Result<PathBuf, String> {
    let canonical_base = fs::canonicalize(base_dir)
        .map_err(|e| format!("Diretório de builds PoB2 inacessível: {e}"))?;
    let canonical_target = fs::canonicalize(requested)
        .map_err(|e| format!("Arquivo de build PoB2 não encontrado: {e}"))?;

    if !canonical_target.starts_with(&canonical_base) {
        return Err("Acesso negado: caminho fora da pasta de builds do PoB2.".to_string());
    }
    if !canonical_target.is_file() {
        return Err("O caminho especificado não é um arquivo válido.".to_string());
    }
    if canonical_target.extension().and_then(|s| s.to_str()) != Some("xml") {
        return Err("Apenas arquivos .xml de build do PoB2 são permitidos.".to_string());
    }

    Ok(canonical_target)
}

#[tauri::command]
pub fn list_local_pob_builds() -> Result<Vec<LocalPobBuildInfo>, String> {
    let Some(dir) = find_pob2_builds_dir() else {
        return Ok(Vec::new());
    };

    let mut builds = Vec::new();
    let entries = fs::read_dir(&dir).map_err(|e| e.to_string())?;
    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_file() && path.extension().and_then(|s| s.to_str()) == Some("xml") {
            if let Some(stem) = path.file_stem().and_then(|s| s.to_str()) {
                builds.push(LocalPobBuildInfo {
                    name: stem.to_string(),
                    path: path.to_string_lossy().to_string(),
                });
            }
        }
    }
    builds.sort_by(|a, b| a.name.cmp(&b.name));
    Ok(builds)
}

#[tauri::command]
pub fn read_local_pob_build(path: String) -> Result<String, String> {
    let base_dir = find_pob2_builds_dir()
        .ok_or_else(|| "Diretório de builds do Path of Building 2 não encontrado.".to_string())?;
    let safe_path = validate_pob_build_path(&base_dir, Path::new(&path))?;
    let meta = fs::metadata(&safe_path)
        .map_err(|e| format!("Não foi possível verificar tamanho da build PoB2: {e}"))?;
    if meta.len() > MAX_POB_XML_BYTES {
        return Err("Arquivo XML do Path of Building 2 excede o limite de 10 MB.".to_string());
    }
    fs::read_to_string(&safe_path).map_err(|e| format!("Não foi possível ler build PoB2: {e}"))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn create_temp_dir(label: &str) -> PathBuf {
        let nonce = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let dir = std::env::temp_dir().join(format!("exilehud_{label}_{nonce}"));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn test_validate_pob_build_path_allows_xml_inside_base() {
        let base = create_temp_dir("pob_ok");
        let valid_file = base.join("ranger.xml");
        fs::write(&valid_file, "<PathOfBuilding />").unwrap();

        let res = validate_pob_build_path(&base, &valid_file);
        assert!(res.is_ok());

        let _ = fs::remove_dir_all(&base);
    }

    #[test]
    fn test_validate_pob_build_path_blocks_traversal_and_non_xml() {
        let base = create_temp_dir("pob_base");
        let outside = create_temp_dir("pob_outside");
        let outside_file = outside.join("secret.xml");
        fs::write(&outside_file, "<secret />").unwrap();

        let txt_inside = base.join("notes.txt");
        fs::write(&txt_inside, "hello").unwrap();

        let traversal = base.join("..").join(outside.file_name().unwrap()).join("secret.xml");
        assert!(validate_pob_build_path(&base, &traversal).is_err());
        assert!(validate_pob_build_path(&base, &txt_inside).is_err());

        let _ = fs::remove_dir_all(&base);
        let _ = fs::remove_dir_all(&outside);
    }
}
