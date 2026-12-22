mod analytics;
mod builds_browser;
mod client_log;
mod currency_exchange;
mod ggg_oauth;
mod item_capture;
mod observability;
mod pob_local;
mod secure_store;

use std::sync::Mutex;
use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Emitter, LogicalSize, Manager, Position, Size, WindowEvent,
};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

pub(crate) struct LocaleState {
    pub locale: Mutex<String>,
}

pub(crate) fn is_en_locale(locale: &str) -> bool {
    locale.to_lowercase().starts_with("en")
}

struct TrayState {
    user_item: Mutex<MenuItem<tauri::Wry>>,
    toggle_item: Mutex<MenuItem<tauri::Wry>>,
    quit_item: Mutex<MenuItem<tauri::Wry>>,
    last_user_label: Mutex<String>,
    toggle_shortcut_str: Mutex<String>,
}

struct HotkeyState {
    toggle: Mutex<Shortcut>,
    capture: Mutex<Shortcut>,
}

pub(crate) struct OverlayModeState {
    pub mode: Mutex<String>,
}

fn parse_key_code(key: &str) -> Option<Code> {
    match key.to_uppercase().as_str() {
        "A" => Some(Code::KeyA),
        "B" => Some(Code::KeyB),
        "C" => Some(Code::KeyC),
        "D" => Some(Code::KeyD),
        "E" => Some(Code::KeyE),
        "F" => Some(Code::KeyF),
        "G" => Some(Code::KeyG),
        "H" => Some(Code::KeyH),
        "I" => Some(Code::KeyI),
        "J" => Some(Code::KeyJ),
        "K" => Some(Code::KeyK),
        "L" => Some(Code::KeyL),
        "M" => Some(Code::KeyM),
        "N" => Some(Code::KeyN),
        "O" => Some(Code::KeyO),
        "P" => Some(Code::KeyP),
        "Q" => Some(Code::KeyQ),
        "R" => Some(Code::KeyR),
        "S" => Some(Code::KeyS),
        "T" => Some(Code::KeyT),
        "U" => Some(Code::KeyU),
        "V" => Some(Code::KeyV),
        "W" => Some(Code::KeyW),
        "X" => Some(Code::KeyX),
        "Y" => Some(Code::KeyY),
        "Z" => Some(Code::KeyZ),
        "0" => Some(Code::Digit0),
        "1" => Some(Code::Digit1),
        "2" => Some(Code::Digit2),
        "3" => Some(Code::Digit3),
        "4" => Some(Code::Digit4),
        "5" => Some(Code::Digit5),
        "6" => Some(Code::Digit6),
        "7" => Some(Code::Digit7),
        "8" => Some(Code::Digit8),
        "9" => Some(Code::Digit9),
        "F1" => Some(Code::F1),
        "F2" => Some(Code::F2),
        "F3" => Some(Code::F3),
        "F4" => Some(Code::F4),
        "F5" => Some(Code::F5),
        "F6" => Some(Code::F6),
        "F7" => Some(Code::F7),
        "F8" => Some(Code::F8),
        "F9" => Some(Code::F9),
        "F10" => Some(Code::F10),
        "F11" => Some(Code::F11),
        "F12" => Some(Code::F12),
        "SPACE" => Some(Code::Space),
        "TAB" => Some(Code::Tab),
        "INSERT" => Some(Code::Insert),
        "HOME" => Some(Code::Home),
        "END" => Some(Code::End),
        _ => None,
    }
}

fn parse_shortcut_str(input: &str) -> Result<Shortcut, String> {
    let parts: Vec<&str> = input
        .split('+')
        .map(|s| s.trim())
        .filter(|s| !s.is_empty())
        .collect();
    if parts.is_empty() {
        return Err("Atalho vazio.".to_string());
    }

    let mut mods = Modifiers::empty();
    let mut code: Option<Code> = None;

    for (idx, part) in parts.iter().enumerate() {
        let is_last = idx == parts.len() - 1;
        match part.to_uppercase().as_str() {
            "CTRL" | "CONTROL" if !is_last => mods |= Modifiers::CONTROL,
            "ALT" if !is_last => mods |= Modifiers::ALT,
            "SHIFT" if !is_last => mods |= Modifiers::SHIFT,
            "SUPER" | "WIN" | "META" if !is_last => mods |= Modifiers::SUPER,
            _ if is_last => {
                code = parse_key_code(part);
            }
            _ => return Err(format!("Modificador desconhecido: {part}")),
        }
    }

    let key_code = code.ok_or_else(|| format!("Tecla não suportada no atalho: {input}"))?;
    let opt_mods = if mods.is_empty() { None } else { Some(mods) };
    Ok(Shortcut::new(opt_mods, key_code))
}

fn apply_window_mode(app: &tauri::AppHandle, mode: &str) -> Result<String, String> {
    let normalized = if mode == "overlay" { "overlay" } else { "desktop" };
    let window = app
        .get_webview_window("main")
        .ok_or_else(|| "Main window not found".to_string())?;

    if normalized == "overlay" {
        let _ = window.unmaximize();
        let _ = window.set_always_on_top(true);
        let _ = window.set_skip_taskbar(true);
        if let Some(monitor) = window
            .current_monitor()
            .ok()
            .flatten()
            .or_else(|| window.primary_monitor().ok().flatten())
        {
            let _ = window.set_position(Position::Physical(*monitor.position()));
            let _ = window.set_size(Size::Physical(*monitor.size()));
        } else {
            let _ = window.maximize();
        }
    } else {
        let _ = window.unmaximize();
        let _ = window.set_always_on_top(false);
        let _ = window.set_skip_taskbar(false);
        let _ = window.set_size(Size::Logical(LogicalSize::new(1040.0, 740.0)));
        let _ = window.center();
    }

    if let Some(state) = app.try_state::<OverlayModeState>() {
        if let Ok(mut guard) = state.mode.lock() {
            *guard = normalized.to_string();
        }
    }

    let _ = app.emit("exilehud-mode-changed", normalized);
    Ok(normalized.to_string())
}

#[tauri::command]
fn set_window_mode(app: tauri::AppHandle, mode: String) -> Result<String, String> {
    let res = apply_window_mode(&app, &mode)?;
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.set_focus();
    }
    Ok(res)
}

fn toggle_main_window(app: &tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let is_visible = window.is_visible().unwrap_or(false);
        if is_visible {
            let _ = window.set_ignore_cursor_events(false);
            let _ = window.hide();
        } else {
            let app_handle = app.clone();
            std::thread::spawn(move || {
                let captured = item_capture::capture_poe2_item_from_cursor();
                let _ = apply_window_mode(&app_handle, "overlay");
                if let Some(win) = app_handle.get_webview_window("main") {
                    let _ = win.set_ignore_cursor_events(false);
                    let _ = win.show();
                    let _ = win.set_focus();
                }
                if let Some(text) = captured {
                    let _ = app_handle.emit("exilehud-item-captured", text);
                }
            });
        }
    }
}

fn capture_item_via_shortcut(app: &tauri::AppHandle) {
    let app_handle = app.clone();
    std::thread::spawn(move || {
        let captured = item_capture::capture_poe2_item_from_cursor();
        if let Some(win) = app_handle.get_webview_window("main") {
            let is_visible = win.is_visible().unwrap_or(false);
            if !is_visible {
                let _ = apply_window_mode(&app_handle, "overlay");
                let _ = win.set_ignore_cursor_events(false);
                let _ = win.show();
            }
        }
        if let Some(text) = captured {
            let _ = app_handle.emit("exilehud-item-captured", text);
        }
    });
}

#[tauri::command]
fn get_cursor_logical_pos(app: tauri::AppHandle) -> Option<(f64, f64)> {
    let (cx, cy) = item_capture::get_cursor_screen_pos()?;
    let window = app.get_webview_window("main")?;
    let pos = window.outer_position().ok()?;
    let scale = window.scale_factor().ok().unwrap_or(1.0);
    let lx = (cx - pos.x) as f64 / scale;
    let ly = (cy - pos.y) as f64 / scale;
    Some((lx, ly))
}

#[tauri::command]
fn toggle_overlay(app: tauri::AppHandle) -> Result<bool, String> {
    let window = app
        .get_webview_window("main")
        .ok_or_else(|| "Main window not found".to_string())?;

    let is_visible = window.is_visible().map_err(|e| e.to_string())?;
    if is_visible {
        window.hide().map_err(|e| e.to_string())?;
        Ok(false)
    } else {
        window.show().map_err(|e| e.to_string())?;
        window.set_focus().map_err(|e| e.to_string())?;
        Ok(true)
    }
}

fn replace_global_shortcut(
    app: &tauri::AppHandle,
    current: &mut Shortcut,
    new_shortcut: Shortcut,
    shortcut_str: &str,
) -> Result<(), String> {
    if *current == new_shortcut {
        return Ok(());
    }
    let previous = *current;
    let _ = app.global_shortcut().unregister(previous);
    if let Err(err) = app.global_shortcut().register(new_shortcut) {
        // Restore previous shortcut so the user isn't left without a working hotkey
        let _ = app.global_shortcut().register(previous);
        return Err(format!(
            "Não foi possível registrar o atalho '{shortcut_str}': {err}"
        ));
    }
    *current = new_shortcut;
    Ok(())
}

#[tauri::command]
fn update_global_shortcut(
    app: tauri::AppHandle,
    hotkey_state: tauri::State<'_, HotkeyState>,
    tray_state: tauri::State<'_, TrayState>,
    shortcut_str: String,
) -> Result<String, String> {
    let new_shortcut = parse_shortcut_str(&shortcut_str)?;

    let mut current_guard = hotkey_state
        .toggle
        .lock()
        .map_err(|_| "Erro de lock ao atualizar atalho".to_string())?;

    replace_global_shortcut(&app, &mut current_guard, new_shortcut, &shortcut_str)?;

    if let Ok(mut guard) = tray_state.toggle_shortcut_str.lock() {
        *guard = shortcut_str.clone();
    }
    let is_en = app
        .try_state::<LocaleState>()
        .and_then(|s| s.locale.lock().ok().map(|g| is_en_locale(&g)))
        .unwrap_or(false);
    if let Ok(item) = tray_state.toggle_item.lock() {
        let label = if is_en {
            format!("Show / Hide Overlay ({shortcut_str})")
        } else {
            format!("Mostrar / Ocultar Overlay ({shortcut_str})")
        };
        let _ = item.set_text(label);
    }

    Ok(shortcut_str)
}

#[tauri::command]
fn update_capture_shortcut(
    app: tauri::AppHandle,
    hotkey_state: tauri::State<'_, HotkeyState>,
    shortcut_str: String,
) -> Result<String, String> {
    let new_shortcut = parse_shortcut_str(&shortcut_str)?;

    let mut current_guard = hotkey_state
        .capture
        .lock()
        .map_err(|_| "Erro de lock ao atualizar atalho de captura".to_string())?;

    replace_global_shortcut(&app, &mut current_guard, new_shortcut, &shortcut_str)?;

    Ok(shortcut_str)
}

fn refresh_tray_texts(app: &tauri::AppHandle, tray_state: &TrayState, is_en: bool) {
    let user_raw = tray_state
        .last_user_label
        .lock()
        .map(|g| g.clone())
        .unwrap_or_default();
    let clean = user_raw.trim();
    let display = if clean.is_empty() {
        if is_en {
            "Not connected".to_string()
        } else {
            "Não conectado".to_string()
        }
    } else {
        clean.to_string()
    };

    if let Ok(item) = tray_state.user_item.lock() {
        let label = if is_en {
            format!("User: {display}")
        } else {
            format!("Usuário: {display}")
        };
        let _ = item.set_text(label);
    }

    let shortcut_str = tray_state
        .toggle_shortcut_str
        .lock()
        .map(|g| g.clone())
        .unwrap_or_else(|_| "Alt+P".to_string());
    if let Ok(item) = tray_state.toggle_item.lock() {
        let label = if is_en {
            format!("Show / Hide Overlay ({shortcut_str})")
        } else {
            format!("Mostrar / Ocultar Overlay ({shortcut_str})")
        };
        let _ = item.set_text(label);
    }

    if let Ok(item) = tray_state.quit_item.lock() {
        let _ = item.set_text(if is_en { "Quit ExileHUD" } else { "Sair do ExileHUD" });
    }

    if let Some(tray) = app.tray_by_id("exilehud-tray") {
        let _ = tray.set_tooltip(Some(format!("ExileHUD Overlay — {display}")));
    }
}

#[tauri::command]
fn set_locale(
    app: tauri::AppHandle,
    locale_state: tauri::State<'_, LocaleState>,
    tray_state: tauri::State<'_, TrayState>,
    locale: String,
) -> Result<(), String> {
    let normalized = if is_en_locale(&locale) {
        "en-US".to_string()
    } else {
        "pt-BR".to_string()
    };
    if let Ok(mut guard) = locale_state.locale.lock() {
        *guard = normalized.clone();
    }
    refresh_tray_texts(&app, &tray_state, is_en_locale(&normalized));
    Ok(())
}

#[tauri::command]
fn update_tray_user(
    app: tauri::AppHandle,
    state: tauri::State<'_, TrayState>,
    locale_state: tauri::State<'_, LocaleState>,
    user_label: String,
) -> Result<(), String> {
    if let Ok(mut guard) = state.last_user_label.lock() {
        *guard = user_label;
    }
    let is_en = locale_state
        .locale
        .lock()
        .map(|g| is_en_locale(&g))
        .unwrap_or(false);
    refresh_tray_texts(&app, &state, is_en);
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let _sentry_guard = observability::init_sentry();
    observability::install_panic_hook();

    let default_toggle_shortcut = Shortcut::new(Some(Modifiers::ALT), Code::KeyP);
    let default_capture_shortcut = Shortcut::new(Some(Modifiers::ALT), Code::KeyD);

    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(move |app, shortcut, event| {
                    if event.state() == ShortcutState::Pressed {
                        if let Some(hotkey_state) = app.try_state::<HotkeyState>() {
                            let is_toggle = hotkey_state
                                .toggle
                                .lock()
                                .map(|g| shortcut == &*g)
                                .unwrap_or(false);
                            if is_toggle {
                                toggle_main_window(app);
                                return;
                            }
                            let is_capture = hotkey_state
                                .capture
                                .lock()
                                .map(|g| shortcut == &*g)
                                .unwrap_or(false);
                            if is_capture {
                                capture_item_via_shortcut(app);
                            }
                        }
                    }
                })
                .build(),
        )
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                match window.label() {
                    // Keep running in background tray when user closes the main overlay window
                    "main" => {
                        api.prevent_close();
                        let _ = window.hide();
                    }
                    // Cache the Mobalytics page in memory & persist its last URL on close
                    builds_browser::BUILDS_BROWSER_LABEL => {
                        let app = window.app_handle();
                        if let Some(wv) = app.get_webview_window(builds_browser::BUILDS_BROWSER_LABEL) {
                            if let Ok(current_url) = wv.url() {
                                builds_browser::save_last_builds_url(app, &current_url);
                            }
                        }
                        api.prevent_close();
                        let _ = window.hide();
                    }
                    _ => {}
                }
            }
        })
        .setup(move |app| {
            observability::init_logging(app.handle());
            app.manage(ggg_oauth::GggAuthState::from_secure_store());
            app.manage(OverlayModeState {
                mode: Mutex::new("desktop".to_string()),
            });
            app.manage(HotkeyState {
                toggle: Mutex::new(default_toggle_shortcut),
                capture: Mutex::new(default_capture_shortcut),
            });

            if let Err(err) = app.global_shortcut().register(default_toggle_shortcut) {
                let msg = format!("Failed to register global shortcut Alt+P: {err}");
                eprintln!("{msg}");
                observability::log_event("WARN", "hotkey", &msg);
            }
            if let Err(err) = app.global_shortcut().register(default_capture_shortcut) {
                let msg = format!("Failed to register global shortcut Alt+D: {err}");
                eprintln!("{msg}");
                observability::log_event("WARN", "hotkey", &msg);
            }

            let user_item = MenuItem::with_id(
                app,
                "user_info",
                "Usuário: Não conectado",
                false,
                None::<&str>,
            )?;
            let sep = PredefinedMenuItem::separator(app)?;
            let toggle_item = MenuItem::with_id(
                app,
                "toggle_overlay",
                "Mostrar / Ocultar Overlay (Alt+P)",
                true,
                None::<&str>,
            )?;
            let quit_item =
                MenuItem::with_id(app, "quit_app", "Sair do ExileHUD", true, None::<&str>)?;

            let menu = Menu::with_items(app, &[&user_item, &sep, &toggle_item, &quit_item])?;

            app.manage(LocaleState {
                locale: Mutex::new("pt-BR".to_string()),
            });
            app.manage(TrayState {
                user_item: Mutex::new(user_item),
                toggle_item: Mutex::new(toggle_item),
                quit_item: Mutex::new(quit_item),
                last_user_label: Mutex::new(String::new()),
                toggle_shortcut_str: Mutex::new("Alt+P".to_string()),
            });

            let mut tray_builder = TrayIconBuilder::with_id("exilehud-tray")
                .menu(&menu)
                .tooltip("ExileHUD Overlay — Não conectado")
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "toggle_overlay" => toggle_main_window(app),
                    "quit_app" => {
                        analytics::flush_on_exit();
                        app.exit(0);
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        toggle_main_window(tray.app_handle());
                    }
                });

            if let Some(icon) = app.default_window_icon().cloned() {
                tray_builder = tray_builder.icon(icon);
            }

            tray_builder.build(app)?;

            client_log::start_client_log_watcher(app.handle().clone());
            analytics::init_analytics(app.handle());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            toggle_overlay,
            set_window_mode,
            update_global_shortcut,
            update_capture_shortcut,
            get_cursor_logical_pos,
            builds_browser::open_builds_browser,
            set_locale,
            update_tray_user,
            ggg_oauth::start_ggg_oauth,
            ggg_oauth::get_ggg_auth_status,
            ggg_oauth::logout_ggg,
            ggg_oauth::fetch_ggg_characters,
            ggg_oauth::fetch_ggg_character_detail,
            pob_local::list_local_pob_builds,
            pob_local::read_local_pob_build,
            client_log::get_client_log_status,
            client_log::set_client_log_path,
            currency_exchange::fetch_currency_exchange,
            currency_exchange::fetch_poe2_static_items,
            currency_exchange::fetch_poe2_trade_stats,
            observability::write_log,
            observability::get_telemetry_status,
            observability::set_telemetry_enabled,
            observability::export_diagnostics,
            observability::open_logs_folder,
            analytics::track_usage,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_parse_shortcut_str_valid() {
        assert!(parse_shortcut_str("Alt+P").is_ok());
        assert!(parse_shortcut_str("Ctrl+Shift+F1").is_ok());
        assert!(parse_shortcut_str("Space").is_ok());
    }

    #[test]
    fn test_parse_shortcut_str_invalid() {
        assert!(parse_shortcut_str("").is_err());
        assert!(parse_shortcut_str("UnknownMod+P").is_err());
        assert!(parse_shortcut_str("Alt+UnknownKey").is_err());
    }
}
