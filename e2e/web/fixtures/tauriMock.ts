import type { Page } from '@playwright/test';
import { deflate } from 'pako';

export interface TauriMockOptions {
  clipboardText?: string;
}

export async function installTauriMock(page: Page, options: TauriMockOptions = {}): Promise<void> {
  const clipboardText = options.clipboardText ?? '';

  await page.addInitScript(
    ({ initialClipboard }) => {
      let callbackCounter = 1;
      const callbacks = new Map<number, (payload: unknown) => void>();
      let listenerCounter = 1;

      const tauriInternals = {
        metadata: {
          currentWindow: { label: 'main' },
          currentWebview: { label: 'main', windowLabel: 'main' },
          windows: [{ label: 'main' }],
          webviews: [{ label: 'main', windowLabel: 'main' }],
        },
        transformCallback(callback: (payload: unknown) => void, once = false) {
          const id = callbackCounter++;
          callbacks.set(id, (payload: unknown) => {
            if (once) callbacks.delete(id);
            callback(payload);
          });
          return id;
        },
        unregisterCallback(id: number) {
          callbacks.delete(id);
        },
        runCallback(id: number, data: unknown) {
          const cb = callbacks.get(id);
          if (cb) cb(data);
        },
        async invoke(cmd: string, args: Record<string, unknown> = {}) {
          switch (cmd) {
            case 'get_client_log_status':
              return { active: false, path: '' };
            case 'get_ggg_auth_status':
              return { authenticated: false };
            case 'get_telemetry_status':
              return { enabled: false };
            case 'set_telemetry_enabled':
              return Boolean(args.enabled);
            case 'list_local_pob_builds':
              return [];
            case 'update_global_shortcut':
            case 'update_capture_shortcut':
              return String(args.shortcutStr ?? '');
            case 'update_tray_user':
            case 'set_locale':
            case 'set_window_mode':
            case 'write_log':
            case 'track_usage':
              return null;
            case 'fetch_poe2_trade_stats':
              return [];
            case 'fetch_poe2_static_items':
              return [];
            case 'plugin:clipboard-manager|read_text':
              return initialClipboard;
            case 'plugin:event|listen':
              return listenerCounter++;
            case 'plugin:event|unlisten':
              return null;
            case 'plugin:window|is_maximized':
              return false;
            default:
              return null;
          }
        },
      };

      const w = window as unknown as Record<string, unknown>;
      w.__TAURI_INTERNALS__ = tauriInternals;
      w.__TAURI_EVENT_PLUGIN_INTERNALS__ = {
        unregisterListener: () => {},
      };
    },
    { initialClipboard: clipboardText }
  );
}

export function encodePob2XmlToCode(xml: string): string {
  const compressed = deflate(xml);
  let binary = '';
  for (let i = 0; i < compressed.length; i++) {
    binary += String.fromCharCode(compressed[i]);
  }
  return Buffer.from(binary, 'binary')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}
