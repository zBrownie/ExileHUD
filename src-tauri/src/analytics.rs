use crate::observability;
use rand::RngCore;
use serde::Serialize;
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;
use std::sync::{Mutex, OnceLock};
use std::time::Duration;
use tauri::{AppHandle, Manager};

const INSTALL_ID_FILE: &str = "analytics-install-id.txt";
const FLUSH_INTERVAL_SECS: u64 = 300; // 5 minutes
const MAX_PENDING_KEYS: usize = 64;
const MAX_EVENT_NAME_LEN: usize = 64;

static INSTALL_ID: OnceLock<String> = OnceLock::new();
static EVENT_BUFFER: OnceLock<Mutex<HashMap<String, u64>>> = OnceLock::new();
static APP_LOCALE_REF: OnceLock<Mutex<String>> = OnceLock::new();

fn buffer_mutex() -> &'static Mutex<HashMap<String, u64>> {
    EVENT_BUFFER.get_or_init(|| Mutex::new(HashMap::new()))
}

fn supabase_config() -> Option<(&'static str, &'static str)> {
    let url = option_env!("POETIPS_SUPABASE_URL")?.trim().trim_end_matches('/');
    let key = option_env!("POETIPS_SUPABASE_ANON_KEY")?.trim();
    if url.is_empty() || key.is_empty() {
        return None;
    }
    Some((url, key))
}

pub fn is_analytics_configured() -> bool {
    supabase_config().is_some()
}

fn generate_uuid_v4() -> String {
    let mut bytes = [0u8; 16];
    rand::thread_rng().fill_bytes(&mut bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
    bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant RFC 4122
    format!(
        "{:02x}{:02x}{:02x}{:02x}-{:02x}{:02x}-{:02x}{:02x}-{:02x}{:02x}-{:02x}{:02x}{:02x}{:02x}{:02x}{:02x}",
        bytes[0], bytes[1], bytes[2], bytes[3],
        bytes[4], bytes[5],
        bytes[6], bytes[7],
        bytes[8], bytes[9],
        bytes[10], bytes[11], bytes[12], bytes[13], bytes[14], bytes[15]
    )
}

fn load_or_create_install_id(data_dir: &PathBuf) -> String {
    let path = data_dir.join(INSTALL_ID_FILE);
    if let Ok(existing) = fs::read_to_string(&path) {
        let trimmed = existing.trim();
        if trimmed.len() == 36 && trimmed.chars().all(|c| c.is_ascii_hexdigit() || c == '-') {
            return trimmed.to_string();
        }
    }
    let id = generate_uuid_v4();
    let _ = fs::create_dir_all(data_dir);
    let _ = fs::write(&path, &id);
    id
}

fn sanitize_event_name(raw: &str) -> Option<String> {
    let trimmed = raw.trim().to_lowercase();
    if trimmed.is_empty() || trimmed.len() > MAX_EVENT_NAME_LEN {
        return None;
    }
    if !trimmed
        .chars()
        .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '_' || c == '-')
    {
        return None;
    }
    Some(trimmed)
}

#[derive(Debug, Serialize)]
struct SupabaseUsageRow<'a> {
    install_id: &'a str,
    event_name: &'a str,
    count: u64,
    app_version: &'a str,
    os: &'a str,
    locale: &'a str,
}

pub fn init_analytics(app: &AppHandle) {
    if let Ok(data_dir) = app.path().app_local_data_dir() {
        let id = load_or_create_install_id(&data_dir);
        let _ = INSTALL_ID.set(id);
    }

    if let Some(locale_state) = app.try_state::<crate::LocaleState>() {
        if let Ok(loc) = locale_state.locale.lock() {
            let _ = APP_LOCALE_REF.set(Mutex::new(loc.clone()));
        }
    }

    // Spawn periodic background flush
    let app_handle = app.clone();
    std::thread::spawn(move || loop {
        std::thread::sleep(Duration::from_secs(FLUSH_INTERVAL_SECS));
        sync_locale_from_app(&app_handle);
        tauri::async_runtime::block_on(flush_events_async());
    });
}

fn sync_locale_from_app(app: &AppHandle) {
    if let Some(locale_state) = app.try_state::<crate::LocaleState>() {
        if let Ok(loc) = locale_state.locale.lock() {
            if let Some(target) = APP_LOCALE_REF.get() {
                if let Ok(mut g) = target.lock() {
                    *g = loc.clone();
                }
            }
        }
    }
}

pub fn record_event(event_name: &str) {
    if !observability::is_telemetry_enabled() {
        return;
    }
    let Some(clean_name) = sanitize_event_name(event_name) else {
        return;
    };

    let mut guard = match buffer_mutex().lock() {
        Ok(g) => g,
        Err(poisoned) => poisoned.into_inner(),
    };

    if !guard.contains_key(&clean_name) && guard.len() >= MAX_PENDING_KEYS {
        return;
    }

    let entry = guard.entry(clean_name).or_insert(0);
    *entry = entry.saturating_add(1);
}

pub fn clear_buffer() {
    let mut guard = match buffer_mutex().lock() {
        Ok(g) => g,
        Err(poisoned) => poisoned.into_inner(),
    };
    guard.clear();
}

fn drain_buffer() -> Vec<(String, u64)> {
    let mut guard = match buffer_mutex().lock() {
        Ok(g) => g,
        Err(poisoned) => poisoned.into_inner(),
    };
    guard.drain().collect()
}

fn restore_buffer(items: Vec<(String, u64)>) {
    let mut guard = match buffer_mutex().lock() {
        Ok(g) => g,
        Err(poisoned) => poisoned.into_inner(),
    };
    for (k, v) in items {
        if guard.len() >= MAX_PENDING_KEYS && !guard.contains_key(&k) {
            continue;
        }
        let entry = guard.entry(k).or_insert(0);
        *entry = entry.saturating_add(v);
    }
}

fn current_locale() -> String {
    APP_LOCALE_REF
        .get()
        .and_then(|m| m.lock().ok().map(|l| l.clone()))
        .unwrap_or_else(|| "unknown".to_string())
}

pub async fn flush_events_async() {
    if !observability::is_telemetry_enabled() {
        clear_buffer();
        return;
    }
    let Some((base_url, anon_key)) = supabase_config() else {
        return;
    };

    let batch = drain_buffer();
    if batch.is_empty() {
        return;
    }

    let install_id = INSTALL_ID
        .get()
        .map(|s| s.as_str())
        .unwrap_or("unknown");
    let locale = current_locale();
    let app_version = env!("CARGO_PKG_VERSION");
    let os = std::env::consts::OS;

    let rows: Vec<SupabaseUsageRow<'_>> = batch
        .iter()
        .map(|(event_name, count)| SupabaseUsageRow {
            install_id,
            event_name,
            count: *count,
            app_version,
            os,
            locale: &locale,
        })
        .collect();

    let endpoint = format!("{base_url}/rest/v1/usage_events");
    let client = match crate::ggg_oauth::build_http_client() {
        Ok(c) => c,
        Err(_) => {
            restore_buffer(batch);
            return;
        }
    };

    let res = client
        .post(&endpoint)
        .timeout(Duration::from_secs(5))
        .header("apikey", anon_key)
        .header("Authorization", format!("Bearer {anon_key}"))
        .header("Content-Type", "application/json")
        .header("Prefer", "return=minimal")
        .json(&rows)
        .send()
        .await;

    match res {
        Ok(resp) if resp.status().is_success() => {}
        Ok(resp) => {
            observability::log_event(
                "WARN",
                "analytics",
                &format!("Supabase flush failed with status {}", resp.status()),
            );
            restore_buffer(batch);
        }
        Err(err) => {
            observability::log_event(
                "WARN",
                "analytics",
                &format!("Supabase flush network error: {err}"),
            );
            restore_buffer(batch);
        }
    }
}

/// Best-effort flush on app exit (uses the 5s reqwest client timeout).
pub fn flush_on_exit() {
    if !observability::is_telemetry_enabled() || !is_analytics_configured() {
        return;
    }
    tauri::async_runtime::block_on(flush_events_async());
}

#[tauri::command]
pub fn track_usage(event_name: String) {
    record_event(&event_name);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_generate_uuid_v4_format() {
        let id = generate_uuid_v4();
        assert_eq!(id.len(), 36);
        assert_eq!(id.chars().nth(8), Some('-'));
        assert_eq!(id.chars().nth(13), Some('-'));
        assert_eq!(id.chars().nth(14), Some('4'));
        assert_eq!(id.chars().nth(18), Some('-'));
        assert_eq!(id.chars().nth(23), Some('-'));
    }

    #[test]
    fn test_sanitize_event_name() {
        assert_eq!(
            sanitize_event_name("  Modal_Skill_Tree  "),
            Some("modal_skill_tree".to_string())
        );
        assert_eq!(sanitize_event_name(""), None);
        assert_eq!(sanitize_event_name("invalid space"), None);
        assert_eq!(sanitize_event_name("invalid/slash"), None);
        assert_eq!(sanitize_event_name(&"a".repeat(65)), None);
    }

    #[test]
    fn test_buffer_drain_and_restore() {
        clear_buffer();
        restore_buffer(vec![
            ("modal_skill_tree".to_string(), 3),
            ("item_captured".to_string(), 5),
        ]);
        let drained = drain_buffer();
        assert_eq!(drained.len(), 2);
        assert!(drain_buffer().is_empty());
    }
}
