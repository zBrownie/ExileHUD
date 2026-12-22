#[cfg(target_os = "windows")]
mod win32 {
    use std::ffi::OsString;
    use std::mem::size_of;
    use std::os::windows::ffi::{OsStrExt, OsStringExt};
    use std::ptr::{copy_nonoverlapping, null_mut};
    use std::thread;
    use std::time::{Duration, Instant};

    use windows_sys::Win32::Foundation::{
        CloseHandle, GlobalFree, BOOL, FALSE, HGLOBAL, HWND, LPARAM, POINT, TRUE,
    };
    use windows_sys::Win32::System::DataExchange::{
        CloseClipboard, EmptyClipboard, GetClipboardData, GetClipboardSequenceNumber,
        OpenClipboard, SetClipboardData,
    };
    use windows_sys::Win32::System::Memory::{GlobalAlloc, GlobalLock, GlobalUnlock, GMEM_MOVEABLE};
    use windows_sys::Win32::System::Threading::{
        GetCurrentProcessId, OpenProcess, QueryFullProcessImageNameW,
        PROCESS_QUERY_LIMITED_INFORMATION,
    };
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::{
        GetAsyncKeyState, SendInput, INPUT, INPUT_0, INPUT_KEYBOARD, KEYBDINPUT, KEYEVENTF_KEYUP,
        VIRTUAL_KEY, VK_C, VK_CONTROL, VK_LMENU, VK_LSHIFT, VK_LWIN, VK_MENU, VK_RMENU, VK_RSHIFT,
        VK_RWIN, VK_SHIFT,
    };
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        EnumWindows, GetCursorPos, GetForegroundWindow, GetWindowThreadProcessId,
        IsWindowVisible, SetForegroundWindow,
    };

    const CF_UNICODETEXT: u32 = 13;

    fn get_process_name_for_hwnd(hwnd: HWND) -> Option<String> {
        unsafe {
            let mut pid: u32 = 0;
            GetWindowThreadProcessId(hwnd, &mut pid);
            if pid == 0 {
                return None;
            }
            let handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, FALSE, pid);
            if handle.is_null() {
                return None;
            }
            let mut buf = [0u16; 512];
            let mut len = buf.len() as u32;
            let ok = QueryFullProcessImageNameW(handle, 0, buf.as_mut_ptr(), &mut len);
            CloseHandle(handle);
            if ok == 0 || len == 0 {
                return None;
            }
            let path = OsString::from_wide(&buf[..len as usize])
                .to_string_lossy()
                .to_lowercase();
            let exe = path.rsplit('\\').next().unwrap_or(&path).to_string();
            Some(exe)
        }
    }

    fn is_poe2_hwnd(hwnd: HWND) -> bool {
        if hwnd.is_null() {
            return false;
        }
        if let Some(exe) = get_process_name_for_hwnd(hwnd) {
            return exe.contains("pathofexile");
        }
        false
    }

    unsafe extern "system" fn enum_poe2_window_proc(hwnd: HWND, lparam: LPARAM) -> BOOL {
        let visible = unsafe { IsWindowVisible(hwnd) != FALSE };
        if visible && is_poe2_hwnd(hwnd) {
            unsafe {
                let out = &mut *(lparam as *mut HWND);
                *out = hwnd;
            }
            return FALSE;
        }
        TRUE
    }

    fn find_poe2_window() -> Option<HWND> {
        let mut found: HWND = null_mut();
        unsafe {
            EnumWindows(
                Some(enum_poe2_window_proc),
                &mut found as *mut HWND as LPARAM,
            );
        }
        if found.is_null() {
            None
        } else {
            Some(found)
        }
    }

    fn is_own_process_hwnd(hwnd: HWND) -> bool {
        if hwnd.is_null() {
            return false;
        }
        unsafe {
            let mut pid: u32 = 0;
            GetWindowThreadProcessId(hwnd, &mut pid);
            pid != 0 && pid == GetCurrentProcessId()
        }
    }

    fn read_clipboard_text() -> Option<String> {
        unsafe {
            if OpenClipboard(null_mut()) == FALSE {
                return None;
            }
            let result = (|| {
                let handle = GetClipboardData(CF_UNICODETEXT);
                if handle.is_null() {
                    return None;
                }
                let ptr = GlobalLock(handle as HGLOBAL) as *const u16;
                if ptr.is_null() {
                    return None;
                }
                let mut len = 0usize;
                while *ptr.add(len) != 0 {
                    len += 1;
                }
                let slice = std::slice::from_raw_parts(ptr, len);
                let text = String::from_utf16_lossy(slice);
                GlobalUnlock(handle as HGLOBAL);
                Some(text)
            })();
            CloseClipboard();
            result
        }
    }

    fn write_clipboard_text(text: &str) {
        let wide: Vec<u16> = std::ffi::OsStr::new(text)
            .encode_wide()
            .chain(std::iter::once(0))
            .collect();
        let bytes = wide.len() * size_of::<u16>();

        unsafe {
            if OpenClipboard(null_mut()) == FALSE {
                return;
            }
            EmptyClipboard();
            let hmem = GlobalAlloc(GMEM_MOVEABLE, bytes);
            if !hmem.is_null() {
                let ptr = GlobalLock(hmem) as *mut u16;
                if !ptr.is_null() {
                    copy_nonoverlapping(wide.as_ptr(), ptr, wide.len());
                    GlobalUnlock(hmem);
                    if SetClipboardData(CF_UNICODETEXT, hmem).is_null() {
                        GlobalFree(hmem);
                    }
                } else {
                    GlobalFree(hmem);
                }
            }
            CloseClipboard();
        }
    }

    fn key_input(vk: VIRTUAL_KEY, flags: u32) -> INPUT {
        INPUT {
            r#type: INPUT_KEYBOARD,
            Anonymous: INPUT_0 {
                ki: KEYBDINPUT {
                    wVk: vk,
                    wScan: 0,
                    dwFlags: flags,
                    time: 0,
                    dwExtraInfo: 0,
                },
            },
        }
    }

    fn send_ctrl_c() {
        let mut inputs: Vec<INPUT> = Vec::with_capacity(12);

        // Release any held modifier keys from the global shortcut (e.g., Alt+P / Alt+D)
        let modifiers_to_release = [
            VK_MENU,
            VK_LMENU,
            VK_RMENU,
            VK_SHIFT,
            VK_LSHIFT,
            VK_RSHIFT,
            VK_LWIN,
            VK_RWIN,
        ];
        unsafe {
            for vk in modifiers_to_release {
                if GetAsyncKeyState(vk as i32) < 0 {
                    inputs.push(key_input(vk, KEYEVENTF_KEYUP));
                }
            }
        }

        inputs.push(key_input(VK_CONTROL, 0));
        inputs.push(key_input(VK_C, 0));
        inputs.push(key_input(VK_C, KEYEVENTF_KEYUP));
        inputs.push(key_input(VK_CONTROL, KEYEVENTF_KEYUP));

        unsafe {
            SendInput(
                inputs.len() as u32,
                inputs.as_ptr(),
                size_of::<INPUT>() as i32,
            );
        }
    }

    /// Checks whether Path of Exile 2 is the active foreground window (or our overlay is
    /// currently focused with PoE 2 running), sends Ctrl+C to copy the hovered item, waits
    /// briefly for the clipboard to update, and restores the previous clipboard text.
    pub fn capture_poe2_item_from_cursor() -> Option<String> {
        let fg = unsafe { GetForegroundWindow() };

        if is_poe2_hwnd(fg) {
            // PoE 2 is already in focus
        } else if is_own_process_hwnd(fg) {
            // User clicked inside our overlay while in pass-through mode; focus PoE 2 briefly
            let poe_hwnd = find_poe2_window()?;
            unsafe {
                SetForegroundWindow(poe_hwnd);
            }
            thread::sleep(Duration::from_millis(25));
        } else {
            // Another unrelated app (browser, editor, etc.) is focused — do not send Ctrl+C
            return None;
        }

        let prev_clipboard = read_clipboard_text();
        let seq_before = unsafe { GetClipboardSequenceNumber() };

        send_ctrl_c();

        let deadline = Instant::now() + Duration::from_millis(160);
        let mut changed = false;
        while Instant::now() < deadline {
            thread::sleep(Duration::from_millis(12));
            let seq_now = unsafe { GetClipboardSequenceNumber() };
            if seq_now != seq_before {
                changed = true;
                break;
            }
        }

        if !changed {
            return None;
        }

        let captured = read_clipboard_text();

        // Restore the user's previous clipboard content
        if let Some(prev) = prev_clipboard {
            write_clipboard_text(&prev);
        }

        captured.filter(|s| !s.trim().is_empty())
    }

    pub fn get_cursor_screen_pos() -> Option<(i32, i32)> {
        let mut pt = POINT { x: 0, y: 0 };
        let ok = unsafe { GetCursorPos(&mut pt) };
        if ok != FALSE {
            Some((pt.x, pt.y))
        } else {
            None
        }
    }
}

#[cfg(target_os = "windows")]
pub use win32::{capture_poe2_item_from_cursor, get_cursor_screen_pos};

#[cfg(not(target_os = "windows"))]
pub fn capture_poe2_item_from_cursor() -> Option<String> {
    None
}

#[cfg(not(target_os = "windows"))]
pub fn get_cursor_screen_pos() -> Option<(i32, i32)> {
    None
}
