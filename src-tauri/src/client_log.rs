use serde::Serialize;
use std::fs::File;
use std::io::{BufRead, BufReader, Seek, SeekFrom};
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager};

#[derive(Debug, Clone, Serialize)]
pub struct ZoneEnteredPayload {
    pub zone: String,
    pub log_path: String,
}

#[derive(Debug, Serialize)]
pub struct ClientLogStatus {
    pub active: bool,
    pub path: Option<String>,
}

pub struct ClientLogState {
    pub path: Arc<Mutex<Option<PathBuf>>>,
}

pub fn find_default_client_log() -> Option<PathBuf> {
    let mut candidates = vec![
        PathBuf::from(r"C:\Program Files (x86)\Grinding Gear Games\Path of Exile 2\logs\Client.txt"),
        PathBuf::from(r"C:\Program Files\Grinding Gear Games\Path of Exile 2\logs\Client.txt"),
        PathBuf::from(r"C:\Program Files (x86)\Steam\steamapps\common\Path of Exile 2\logs\Client.txt"),
        PathBuf::from(r"D:\SteamLibrary\steamapps\common\Path of Exile 2\logs\Client.txt"),
        PathBuf::from(r"E:\SteamLibrary\steamapps\common\Path of Exile 2\logs\Client.txt"),
    ];

    if let Ok(home) = std::env::var("HOME") {
        let base = PathBuf::from(home);
        candidates.push(base.join(".steam/steam/steamapps/common/Path of Exile 2/logs/Client.txt"));
        candidates.push(base.join(".local/share/Steam/steamapps/common/Path of Exile 2/logs/Client.txt"));
        candidates.push(base.join("Library/Application Support/Steam/steamapps/common/Path of Exile 2/logs/Client.txt"));
        candidates.push(base.join("Library/Caches/com.GGG.PathOfExile2/Logs/Client.txt"));
    }

    candidates
        .into_iter()
        .find(|p| p.exists() && p.is_file())
}

pub fn extract_zone_from_log_line(line: &str) -> Option<String> {
    let idx = line.find("You have entered ")?;
    let zone = line[idx + "You have entered ".len()..]
        .trim()
        .trim_end_matches('.')
        .to_string();
    if zone.is_empty() {
        None
    } else {
        Some(zone)
    }
}

pub fn start_client_log_watcher(app: AppHandle) {
    let initial_path = find_default_client_log();
    let path_arc = Arc::new(Mutex::new(initial_path));
    app.manage(ClientLogState {
        path: Arc::clone(&path_arc),
    });

    thread::spawn(move || {
        let mut last_path: Option<PathBuf> = None;
        let mut offset: u64 = 0;

        loop {
            thread::sleep(Duration::from_millis(1200));

            let current_path = {
                let guard = path_arc.lock().ok();
                guard.and_then(|g| g.clone())
            };

            let Some(path) = current_path else {
                last_path = None;
                offset = 0;
                continue;
            };

            if !path.exists() {
                continue;
            }

            // On first attach to a file, seek to the end so we only react to new events
            if last_path.as_ref() != Some(&path) {
                last_path = Some(path.clone());
                offset = std::fs::metadata(&path).map(|m| m.len()).unwrap_or(0);
                continue;
            }

            let Ok(meta) = std::fs::metadata(&path) else {
                continue;
            };
            let len = meta.len();
            if len < offset {
                offset = 0;
            }
            if len == offset {
                continue;
            }

            let Ok(mut file) = File::open(&path) else {
                continue;
            };
            if file.seek(SeekFrom::Start(offset)).is_err() {
                continue;
            }

            let mut reader = BufReader::new(file);
            let mut buf = Vec::new();
            while let Ok(bytes_read) = reader.read_until(b'\n', &mut buf) {
                if bytes_read == 0 {
                    break;
                }
                offset += bytes_read as u64;

                let line = String::from_utf8_lossy(&buf);
                if let Some(zone) = extract_zone_from_log_line(&line) {
                    let _ = app.emit(
                        "poe2-zone-entered",
                        ZoneEnteredPayload {
                            zone,
                            log_path: path.to_string_lossy().to_string(),
                        },
                    );
                }
                buf.clear();
            }
        }
    });
}

#[tauri::command]
pub fn get_client_log_status(state: tauri::State<'_, ClientLogState>) -> ClientLogStatus {
    let path = state
        .path
        .lock()
        .ok()
        .and_then(|g| g.clone())
        .map(|p| p.to_string_lossy().to_string());
    ClientLogStatus {
        active: path.is_some(),
        path,
    }
}

fn validate_client_log_path(raw_path: &str) -> Result<PathBuf, String> {
    let trimmed = raw_path.trim();
    if trimmed.is_empty() {
        return Err("Informe o caminho completo do Client.txt.".to_string());
    }
    let canonical = std::fs::canonicalize(trimmed)
        .map_err(|_| "Arquivo Client.txt não encontrado neste caminho.".to_string())?;
    if !canonical.is_file() {
        return Err("O caminho especificado não é um arquivo válido.".to_string());
    }
    let is_client_txt = canonical
        .file_name()
        .and_then(|s| s.to_str())
        .map(|name| name.eq_ignore_ascii_case("client.txt"))
        .unwrap_or(false);
    if !is_client_txt {
        return Err("O arquivo de log deve ser o Client.txt do Path of Exile 2.".to_string());
    }
    Ok(canonical)
}

#[tauri::command]
pub fn set_client_log_path(
    state: tauri::State<'_, ClientLogState>,
    path: String,
) -> Result<ClientLogStatus, String> {
    let canonical = validate_client_log_path(&path)?;
    let display_path = canonical.to_string_lossy().to_string();
    if let Ok(mut guard) = state.path.lock() {
        *guard = Some(canonical);
    }
    Ok(ClientLogStatus {
        active: true,
        path: Some(display_path),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    #[test]
    fn test_validate_client_log_path_allows_only_client_txt() {
        let nonce = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let dir = std::env::temp_dir().join(format!("exilehud_log_test_{nonce}"));
        std::fs::create_dir_all(&dir).unwrap();

        let valid = dir.join("Client.txt");
        let invalid_name = dir.join("other.txt");
        std::fs::write(&valid, "").unwrap();
        std::fs::write(&invalid_name, "").unwrap();

        assert!(validate_client_log_path(&valid.to_string_lossy()).is_ok());
        assert!(validate_client_log_path(&invalid_name.to_string_lossy()).is_err());
        assert!(validate_client_log_path("").is_err());

        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn test_extract_zone_from_log_line() {
        let line = "2026/12/21 18:00:00 12345678 abc [INFO Client 1234] : You have entered Clearfell Encampment.\r\n";
        assert_eq!(
            extract_zone_from_log_line(line),
            Some("Clearfell Encampment".to_string())
        );
        assert_eq!(
            extract_zone_from_log_line("2026/12/21 18:00:00 [INFO] : You have entered ."),
            None
        );
        assert_eq!(
            extract_zone_from_log_line("2026/12/21 18:00:00 [INFO] Normal chat line"),
            None
        );
    }
}
