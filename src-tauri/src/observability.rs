use chrono::Utc;
use serde::Serialize;
use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, OnceLock};
use tauri::{AppHandle, Manager};
use tauri_plugin_opener::OpenerExt;

const MAX_LOG_BYTES: u64 = 2 * 1024 * 1024; // 2 MB per log file
const MAX_EXPORT_LINES: usize = 500;
const TELEMETRY_PREF_FILE: &str = "telemetry-opt-in.txt";

static LOG_DIR: OnceLock<PathBuf> = OnceLock::new();
static LOG_LOCK: OnceLock<Mutex<()>> = OnceLock::new();
static TELEMETRY_ENABLED: AtomicBool = AtomicBool::new(false);

fn log_mutex() -> &'static Mutex<()> {
    LOG_LOCK.get_or_init(|| Mutex::new(()))
}

fn current_log_dir() -> PathBuf {
    LOG_DIR
        .get()
        .cloned()
        .unwrap_or_else(|| std::env::temp_dir().join("exilehud-logs"))
}

fn current_log_file() -> PathBuf {
    current_log_dir().join("exilehud.log")
}

fn rotated_log_file() -> PathBuf {
    current_log_dir().join("exilehud.log.1")
}

/// Redacts Windows user directory names and common OAuth/token patterns.
pub fn sanitize_text(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    let lower = input.to_lowercase();
    let bytes = input.as_bytes();
    let lower_bytes = lower.as_bytes();
    let mut i = 0;

    while i < bytes.len() {
        // Redact C:\Users\<username> or C:/Users/<username>
        if i + 9 < lower_bytes.len()
            && (lower_bytes[i..].starts_with(b"\\users\\")
                || lower_bytes[i..].starts_with(b"/users/"))
        {
            let sep = input[i..].chars().next().unwrap_or('\\');
            out.push(sep);
            out.push_str("Users");
            out.push(sep);
            i += 7; // len("/users/")
            while i < bytes.len() && bytes[i] != b'\\' && bytes[i] != b'/' && !bytes[i].is_ascii_whitespace() {
                i += 1;
            }
            out.push_str("<USER>");
            continue;
        }

        // Redact Bearer tokens
        if i + 7 < lower_bytes.len() && lower_bytes[i..].starts_with(b"bearer ") {
            out.push_str("Bearer <REDACTED>");
            i += 7;
            while i < bytes.len()
                && !bytes[i].is_ascii_whitespace()
                && bytes[i] != b'"'
                && bytes[i] != b'\''
            {
                i += 1;
            }
            continue;
        }

        // Redact sensitive key=value parameters (tokens, OAuth codes, API keys)
        let kv_prefixes: &[&[u8]] = &[
            b"access_token=",
            b"refresh_token=",
            b"code_verifier=",
            b"apikey=",
        ];
        let mut matched_kv: Option<&[u8]> = kv_prefixes
            .iter()
            .copied()
            .find(|prefix| i + prefix.len() <= lower_bytes.len() && lower_bytes[i..].starts_with(prefix));

        if matched_kv.is_none()
            && i + 5 <= lower_bytes.len()
            && lower_bytes[i..].starts_with(b"code=")
            && (i == 0 || matches!(bytes[i - 1], b'?' | b'&') || bytes[i - 1].is_ascii_whitespace())
        {
            matched_kv = Some(b"code=");
        }

        if let Some(prefix) = matched_kv {
            out.push_str(&input[i..i + prefix.len()]);
            out.push_str("<REDACTED>");
            i += prefix.len();
            while i < bytes.len()
                && bytes[i] != b'&'
                && !bytes[i].is_ascii_whitespace()
                && bytes[i] != b'"'
                && bytes[i] != b'\''
            {
                i += 1;
            }
            continue;
        }

        // Copy next UTF-8 char
        if let Some(ch) = input[i..].chars().next() {
            out.push(ch);
            i += ch.len_utf8();
        } else {
            break;
        }
    }

    out
}

pub fn is_sentry_configured() -> bool {
    option_env!("POETIPS_SENTRY_DSN")
        .map(|s| !s.trim().is_empty())
        .unwrap_or(false)
}

pub fn is_telemetry_enabled() -> bool {
    TELEMETRY_ENABLED.load(Ordering::Relaxed)
}

/// Initializes Sentry if `POETIPS_SENTRY_DSN` was provided at build time.
/// Events are only sent when `TELEMETRY_ENABLED` is true.
pub fn init_sentry() -> Option<sentry::ClientInitGuard> {
    let dsn = option_env!("POETIPS_SENTRY_DSN")?.trim();
    if dsn.is_empty() {
        return None;
    }

    let guard = sentry::init((
        dsn,
        sentry::ClientOptions {
            release: sentry::release_name!(),
            environment: Some(if cfg!(debug_assertions) {
                "development".into()
            } else {
                "production".into()
            }),
            traces_sample_rate: if cfg!(debug_assertions) { 1.0 } else { 0.1 },
            before_send: Some(Arc::new(|mut event| {
                if !is_telemetry_enabled() {
                    return None;
                }
                if let Some(msg) = event.message.take() {
                    event.message = Some(sanitize_text(&msg));
                }
                for exc in &mut event.exception.values {
                    if let Some(val) = exc.value.take() {
                        exc.value = Some(sanitize_text(&val));
                    }
                }
                Some(event)
            })),
            ..Default::default()
        },
    ));

    Some(guard)
}

/// Installs a panic hook that writes the panic details to the local log file
/// before delegating to the previous hook (such as Sentry's panic handler).
pub fn install_panic_hook() {
    let prev_hook = std::panic::take_hook();
    std::panic::set_hook(Box::new(move |info| {
        let location = info
            .location()
            .map(|l| format!("{}:{}:{}", l.file(), l.line(), l.column()))
            .unwrap_or_else(|| "unknown".to_string());

        let payload = if let Some(s) = info.payload().downcast_ref::<&str>() {
            (*s).to_string()
        } else if let Some(s) = info.payload().downcast_ref::<String>() {
            s.clone()
        } else {
            "Non-string panic payload".to_string()
        };

        log_event(
            "FATAL",
            "rust::panic",
            &format!("Panic at {location}: {payload}"),
        );

        prev_hook(info);
    }));
}

pub fn init_logging(app: &AppHandle) {
    if let Ok(dir) = app.path().app_log_dir() {
        let _ = fs::create_dir_all(&dir);
        let _ = LOG_DIR.set(dir);
    }

    if let Ok(data_dir) = app.path().app_local_data_dir() {
        let pref_path = data_dir.join(TELEMETRY_PREF_FILE);
        if let Ok(raw) = fs::read_to_string(pref_path) {
            let enabled = raw.trim() == "true";
            TELEMETRY_ENABLED.store(enabled, Ordering::Relaxed);
        }
    }

    log_event(
        "INFO",
        "observability",
        &format!(
            "ExileHUD v{} started (os={}, arch={}, sentry_configured={}, telemetry_enabled={})",
            env!("CARGO_PKG_VERSION"),
            std::env::consts::OS,
            std::env::consts::ARCH,
            is_sentry_configured(),
            is_telemetry_enabled(),
        ),
    );
}

pub fn log_event(level: &str, source: &str, message: &str) {
    let _guard = match log_mutex().lock() {
        Ok(g) => g,
        Err(poisoned) => poisoned.into_inner(),
    };

    let log_path = current_log_file();
    if let Some(parent) = log_path.parent() {
        let _ = fs::create_dir_all(parent);
    }

    if let Ok(meta) = fs::metadata(&log_path) {
        if meta.len() >= MAX_LOG_BYTES {
            let rotated = rotated_log_file();
            let _ = fs::remove_file(&rotated);
            let _ = fs::rename(&log_path, &rotated);
        }
    }

    let timestamp = Utc::now().format("%Y-%m-%d %H:%M:%S UTC");
    let clean_msg = sanitize_text(message).replace('\r', "");
    let line = format!(
        "[{timestamp}] [{}] [{}] {clean_msg}\n",
        level.to_uppercase(),
        source.trim()
    );

    if let Ok(mut file) = OpenOptions::new().create(true).append(true).open(&log_path) {
        let _ = file.write_all(line.as_bytes());
        let _ = file.flush();
    }
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DiagnosticsExportResult {
    pub path: String,
    pub content: String,
    pub line_count: usize,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TelemetryStatus {
    pub enabled: bool,
    pub sentry_configured: bool,
    pub log_dir: String,
}

#[tauri::command]
pub fn write_log(level: String, source: String, message: String) {
    let normalized = match level.trim().to_uppercase().as_str() {
        "DEBUG" | "INFO" | "WARN" | "ERROR" | "FATAL" => level.trim().to_uppercase(),
        _ => "INFO".to_string(),
    };
    log_event(&normalized, &source, &message);
}

#[tauri::command]
pub fn get_telemetry_status() -> TelemetryStatus {
    TelemetryStatus {
        enabled: is_telemetry_enabled(),
        sentry_configured: is_sentry_configured(),
        log_dir: current_log_dir().to_string_lossy().to_string(),
    }
}

#[tauri::command]
pub fn set_telemetry_enabled(app: AppHandle, enabled: bool) -> Result<bool, String> {
    TELEMETRY_ENABLED.store(enabled, Ordering::Relaxed);
    if !enabled {
        crate::analytics::clear_buffer();
    }

    if let Ok(data_dir) = app.path().app_local_data_dir() {
        fs::create_dir_all(&data_dir).map_err(|e| format!("Failed to create data dir: {e}"))?;
        let pref_path = data_dir.join(TELEMETRY_PREF_FILE);
        fs::write(pref_path, if enabled { "true" } else { "false" })
            .map_err(|e| format!("Failed to save telemetry preference: {e}"))?;
    }

    log_event(
        "INFO",
        "observability",
        &format!("Telemetry opt-in updated: {enabled}"),
    );
    Ok(enabled)
}

fn read_recent_log_lines(path: &Path, max_lines: usize) -> Vec<String> {
    let Ok(raw) = fs::read_to_string(path) else {
        return Vec::new();
    };
    let lines: Vec<String> = raw.lines().map(sanitize_text).collect();
    if lines.len() <= max_lines {
        lines
    } else {
        lines[lines.len() - max_lines..].to_vec()
    }
}

#[tauri::command]
pub fn export_diagnostics(app: AppHandle) -> Result<DiagnosticsExportResult, String> {
    let log_dir = current_log_dir();
    fs::create_dir_all(&log_dir).map_err(|e| format!("Failed to create log dir: {e}"))?;

    let mut combined_lines = Vec::new();
    let rotated = rotated_log_file();
    if rotated.exists() {
        combined_lines.extend(read_recent_log_lines(&rotated, MAX_EXPORT_LINES / 2));
    }
    combined_lines.extend(read_recent_log_lines(&current_log_file(), MAX_EXPORT_LINES));

    if combined_lines.len() > MAX_EXPORT_LINES {
        combined_lines = combined_lines[combined_lines.len() - MAX_EXPORT_LINES..].to_vec();
    }

    let locale = app
        .try_state::<crate::LocaleState>()
        .and_then(|s| s.locale.lock().ok().map(|l| l.clone()))
        .unwrap_or_else(|| "unknown".to_string());

    let overlay_mode = app
        .try_state::<crate::OverlayModeState>()
        .and_then(|s| s.mode.lock().ok().map(|m| m.clone()))
        .unwrap_or_else(|| "unknown".to_string());

    let header = format!(
        "=== ExileHUD Diagnostics ===\n\
         App Version: {}\n\
         OS / Arch: {} / {}\n\
         Locale: {}\n\
         Overlay Mode: {}\n\
         Telemetry Opt-In: {}\n\
         Sentry Configured: {}\n\
         Exported At: {}\n\
         ===========================\n\n",
        env!("CARGO_PKG_VERSION"),
        std::env::consts::OS,
        std::env::consts::ARCH,
        locale,
        overlay_mode,
        is_telemetry_enabled(),
        is_sentry_configured(),
        Utc::now().format("%Y-%m-%d %H:%M:%S UTC"),
    );

    let line_count = combined_lines.len();
    let body = if combined_lines.is_empty() {
        "(No log entries recorded yet.)".to_string()
    } else {
        combined_lines.join("\n")
    };

    let content = format!("{header}{body}\n");
    let filename = format!(
        "exilehud-diagnostics-{}.txt",
        Utc::now().format("%Y%m%d-%H%M%S")
    );
    let export_path = log_dir.join(filename);
    fs::write(&export_path, &content)
        .map_err(|e| format!("Failed to write diagnostics file: {e}"))?;

    log_event(
        "INFO",
        "observability",
        &format!("Diagnostics exported ({line_count} lines)"),
    );

    Ok(DiagnosticsExportResult {
        path: export_path.to_string_lossy().to_string(),
        content,
        line_count,
    })
}

#[tauri::command]
pub fn open_logs_folder(app: AppHandle) -> Result<(), String> {
    let dir = current_log_dir();
    fs::create_dir_all(&dir).map_err(|e| format!("Failed to create log dir: {e}"))?;
    app.opener()
        .open_path(dir.to_string_lossy().to_string(), None::<&str>)
        .map_err(|e| format!("Failed to open logs folder: {e}"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_sanitize_text_redacts_windows_username_and_bearer() {
        let input = r"Error reading C:\Users\bruno\Documents\Client.txt with Bearer secret_abc_123";
        let sanitized = sanitize_text(input);
        assert!(!sanitized.contains("bruno"));
        assert!(!sanitized.contains("secret_abc_123"));
        assert!(sanitized.contains(r"C:\Users\<USER>\Documents\Client.txt"));
        assert!(sanitized.contains("Bearer <REDACTED>"));
    }

    #[test]
    fn test_sanitize_text_handles_forward_slashes() {
        let input = "Path /Users/alice/AppData/Local/exilehud";
        let sanitized = sanitize_text(input);
        assert_eq!(sanitized, "Path /Users/<USER>/AppData/Local/exilehud");
    }

    #[test]
    fn test_sanitize_text_redacts_oauth_params_and_preserves_exit_code() {
        let input = "GET /callback?code=secret_code_1&state=ok access_token=tok123 exit_code=0";
        let sanitized = sanitize_text(input);
        assert!(!sanitized.contains("secret_code_1"));
        assert!(!sanitized.contains("tok123"));
        assert!(sanitized.contains("code=<REDACTED>"));
        assert!(sanitized.contains("access_token=<REDACTED>"));
        assert!(sanitized.contains("exit_code=0"));
    }
}
