use tauri::{menu::{Menu, MenuItem}, Manager, WebviewUrl, WebviewWindowBuilder};

use crate::{is_en_locale, LocaleState, OverlayModeState};

pub(crate) const BUILDS_BROWSER_LABEL: &str = "mobalytics-browser";
const BUILDS_BROWSER_DEFAULT_URL: &str = "https://mobalytics.gg/poe-2/builds";

fn builds_browser_cache_path(app: &tauri::AppHandle) -> Option<std::path::PathBuf> {
    app.path()
        .app_data_dir()
        .ok()
        .map(|dir| dir.join("mobalytics_last_url.txt"))
}

fn is_valid_mobalytics_url(url: &tauri::Url) -> bool {
    url.scheme() == "https"
        && url
            .host_str()
            .map(|h| h == "mobalytics.gg" || h.ends_with(".mobalytics.gg"))
            .unwrap_or(false)
}

pub(crate) fn is_allowed_builds_browser_url(url: &tauri::Url) -> bool {
    if url.scheme() != "https" {
        return false;
    }
    let Some(host) = url.host_str() else {
        return false;
    };
    host == "mobalytics.gg"
        || host.ends_with(".mobalytics.gg")
        || host == "youtube.com"
        || host.ends_with(".youtube.com")
        || host == "youtu.be"
        || host == "youtube-nocookie.com"
        || host.ends_with(".youtube-nocookie.com")
}

pub(crate) fn save_last_builds_url(app: &tauri::AppHandle, url: &tauri::Url) {
    if !is_valid_mobalytics_url(url) {
        return;
    }
    if let Some(path) = builds_browser_cache_path(app) {
        if let Some(parent) = path.parent() {
            let _ = std::fs::create_dir_all(parent);
        }
        let _ = std::fs::write(path, url.as_str());
    }
}

fn load_last_builds_url(app: &tauri::AppHandle) -> String {
    if let Some(path) = builds_browser_cache_path(app) {
        if let Ok(raw) = std::fs::read_to_string(path) {
            let trimmed = raw.trim();
            if let Ok(parsed) = trimmed.parse::<tauri::Url>() {
                if is_valid_mobalytics_url(&parsed) {
                    return parsed.to_string();
                }
            }
        }
    }
    BUILDS_BROWSER_DEFAULT_URL.to_string()
}

fn attach_builds_browser_menu(app: &tauri::AppHandle, window: &tauri::WebviewWindow) {
    let is_en = app
        .try_state::<LocaleState>()
        .and_then(|s| s.locale.lock().ok().map(|g| is_en_locale(&g)))
        .unwrap_or(false);

    let (back_lbl, forward_lbl, refresh_lbl) = if is_en {
        ("← Back", "Forward →", "↻ Refresh (F5)")
    } else {
        ("← Voltar", "Avançar →", "↻ Atualizar (F5)")
    };

    let Ok(back_item) = MenuItem::with_id(app, "browser_back", back_lbl, true, None::<&str>)
    else {
        return;
    };
    let Ok(forward_item) =
        MenuItem::with_id(app, "browser_forward", forward_lbl, true, None::<&str>)
    else {
        return;
    };
    let Ok(refresh_item) =
        MenuItem::with_id(app, "browser_refresh", refresh_lbl, true, Some("F5"))
    else {
        return;
    };

    if let Ok(menu) = Menu::with_items(app, &[&back_item, &forward_item, &refresh_item]) {
        let _ = window.set_menu(menu);
    }

    window.on_menu_event(|win, event| {
        if let Some(wv) = win.app_handle().get_webview_window(win.label()) {
            match event.id().as_ref() {
                "browser_back" => {
                    let _ = wv.eval("window.history.back();");
                }
                "browser_forward" => {
                    let _ = wv.eval("window.history.forward();");
                }
                "browser_refresh" => {
                    let _ = wv.eval("window.location.reload();");
                }
                _ => {}
            }
        }
    });
}

#[tauri::command]
pub async fn open_builds_browser(app: tauri::AppHandle) -> Result<(), String> {
    let is_overlay = app
        .try_state::<OverlayModeState>()
        .and_then(|state| state.mode.lock().ok().map(|g| g.as_str() == "overlay"))
        .unwrap_or(false);

    if let Some(window) = app.get_webview_window(BUILDS_BROWSER_LABEL) {
        let _ = window.set_always_on_top(is_overlay);
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
        return Ok(());
    }

    let target_url = load_last_builds_url(&app);
    let url = target_url
        .parse::<tauri::Url>()
        .map_err(|e| format!("URL inválida: {e}"))?;

    let app_for_load = app.clone();
    let window = WebviewWindowBuilder::new(&app, BUILDS_BROWSER_LABEL, WebviewUrl::External(url))
        .title("ExileHUD — Mobalytics PoE 2 Builds")
        .inner_size(1200.0, 800.0)
        .min_inner_size(800.0, 560.0)
        .center()
        .visible(true)
        .focused(true)
        .always_on_top(is_overlay)
        .initialization_script(
            "window.addEventListener('keydown', function(e) { if (e.key === 'F5') { e.preventDefault(); window.location.reload(); } });",
        )
        .on_navigation(|url| is_allowed_builds_browser_url(url))
        .on_page_load(move |_window, payload| {
            if matches!(payload.event(), tauri::webview::PageLoadEvent::Finished) {
                save_last_builds_url(&app_for_load, payload.url());
            }
        })
        .build()
        .map_err(|e| format!("Falha ao abrir navegador interno: {e}"))?;

    attach_builds_browser_menu(&app, &window);

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_builds_browser_url_allowlist() {
        let moba = "https://mobalytics.gg/poe-2/builds".parse::<tauri::Url>().unwrap();
        let yt = "https://www.youtube.com/watch?v=dQw4w9WgXcQ".parse::<tauri::Url>().unwrap();
        let ytu = "https://youtu.be/dQw4w9WgXcQ".parse::<tauri::Url>().unwrap();
        let evil = "https://evil.example.com/phish".parse::<tauri::Url>().unwrap();
        let http_yt = "http://www.youtube.com/watch?v=123".parse::<tauri::Url>().unwrap();

        assert!(is_allowed_builds_browser_url(&moba));
        assert!(is_allowed_builds_browser_url(&yt));
        assert!(is_allowed_builds_browser_url(&ytu));
        assert!(!is_allowed_builds_browser_url(&evil));
        assert!(!is_allowed_builds_browser_url(&http_yt));
    }
}
