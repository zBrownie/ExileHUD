import { AppTheme } from '../types/poe';

export const SETTINGS_KEYS = {
  theme: 'exilehud_theme',
  opacity: 'exilehud_opacity',
  hotkey: 'exilehud_hotkey',
  captureHotkey: 'exilehud_capture_hotkey',
  gggClientId: 'exilehud_ggg_client_id',
  gggUsername: 'exilehud_ggg_username',
  gggActiveCharacter: 'exilehud_ggg_active_character',
  legacyGggToken: 'exilehud_ggg_access_token',
} as const;

export const DEFAULT_HOTKEY = 'Alt+P';
export const DEFAULT_CAPTURE_HOTKEY = 'Alt+D';
export const DEFAULT_OPACITY = 0.94;

function hasLocalStorage(): boolean {
  return typeof localStorage !== 'undefined';
}

export interface TimedCacheEntry<T> {
  timestamp: number;
  data: T;
}

/**
 * Reads a JSON value wrapped with `{ timestamp, data }` from localStorage,
 * returning null if missing, malformed, or older than `ttlMs`.
 */
export function readTimedCache<T>(key: string, ttlMs?: number): TimedCacheEntry<T> | null {
  if (!hasLocalStorage()) return null;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<TimedCacheEntry<T>>;
    if (typeof parsed.timestamp !== 'number' || parsed.data === undefined) {
      return null;
    }
    if (ttlMs !== undefined && Date.now() - parsed.timestamp > ttlMs) {
      return null;
    }
    return { timestamp: parsed.timestamp, data: parsed.data };
  } catch {
    return null;
  }
}

/**
 * Writes a JSON value wrapped with `{ timestamp, data }` to localStorage,
 * ignoring quota/availability errors.
 */
export function writeTimedCache<T>(
  key: string,
  data: T,
  timestamp: number = Date.now()
): void {
  if (!hasLocalStorage()) return;
  try {
    const entry: TimedCacheEntry<T> = { timestamp, data };
    localStorage.setItem(key, JSON.stringify(entry));
  } catch {
    // Ignore storage quota errors
  }
}

export function getStoredTheme(): AppTheme {
  if (!hasLocalStorage()) return 'dark';
  return localStorage.getItem(SETTINGS_KEYS.theme) === 'light' ? 'light' : 'dark';
}

export function setStoredTheme(theme: AppTheme): void {
  if (!hasLocalStorage()) return;
  localStorage.setItem(SETTINGS_KEYS.theme, theme);
}

export function getStoredOpacity(): number {
  if (!hasLocalStorage()) return DEFAULT_OPACITY;
  const saved = Number(localStorage.getItem(SETTINGS_KEYS.opacity));
  return Number.isFinite(saved) && saved >= 0.55 && saved <= 1 ? saved : DEFAULT_OPACITY;
}

export function setStoredOpacity(opacity: number): void {
  if (!hasLocalStorage()) return;
  localStorage.setItem(SETTINGS_KEYS.opacity, String(opacity));
}

export function getStoredHotkey(): string {
  if (!hasLocalStorage()) return DEFAULT_HOTKEY;
  return localStorage.getItem(SETTINGS_KEYS.hotkey) || DEFAULT_HOTKEY;
}

export function setStoredHotkey(shortcut: string): void {
  if (!hasLocalStorage()) return;
  localStorage.setItem(SETTINGS_KEYS.hotkey, shortcut);
}

export function getStoredCaptureHotkey(): string {
  if (!hasLocalStorage()) return DEFAULT_CAPTURE_HOTKEY;
  return localStorage.getItem(SETTINGS_KEYS.captureHotkey) || DEFAULT_CAPTURE_HOTKEY;
}

export function setStoredCaptureHotkey(shortcut: string): void {
  if (!hasLocalStorage()) return;
  localStorage.setItem(SETTINGS_KEYS.captureHotkey, shortcut);
}

export function getStoredGggClientId(): string {
  if (!hasLocalStorage()) return '';
  return localStorage.getItem(SETTINGS_KEYS.gggClientId) ?? '';
}

export function setStoredGggClientId(clientId: string): void {
  if (!hasLocalStorage()) return;
  localStorage.setItem(SETTINGS_KEYS.gggClientId, clientId.trim());
}

export function getStoredGggUsername(): string | null {
  if (!hasLocalStorage()) return null;
  return localStorage.getItem(SETTINGS_KEYS.gggUsername);
}

export function setStoredGggUsername(username: string): void {
  if (!hasLocalStorage()) return;
  localStorage.setItem(SETTINGS_KEYS.gggUsername, username);
}

export function getStoredGggActiveCharacter(): string | null {
  if (!hasLocalStorage()) return null;
  return localStorage.getItem(SETTINGS_KEYS.gggActiveCharacter);
}

export function setStoredGggActiveCharacter(charName: string): void {
  if (!hasLocalStorage()) return;
  localStorage.setItem(SETTINGS_KEYS.gggActiveCharacter, charName);
}

export function clearGggSessionStorage(): void {
  if (!hasLocalStorage()) return;
  localStorage.removeItem(SETTINGS_KEYS.gggUsername);
  localStorage.removeItem(SETTINGS_KEYS.gggActiveCharacter);
}

export function purgeLegacyGggToken(): void {
  if (!hasLocalStorage()) return;
  localStorage.removeItem(SETTINGS_KEYS.legacyGggToken);
}
