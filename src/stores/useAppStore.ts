import { create } from 'zustand';
import { logEvent, trackUsage } from '../lib/observability';
import {
  getStoredCaptureHotkey,
  getStoredGggUsername,
  getStoredHotkey,
  getStoredOpacity,
  getStoredTheme,
  setStoredCaptureHotkey,
  setStoredHotkey,
  setStoredOpacity,
  setStoredTheme,
} from '../lib/storage';
import { AppTheme } from '../types/poe';

export type ActiveModal =
  | 'paste'
  | 'catalog'
  | 'currency'
  | 'saveSet'
  | 'savedSets'
  | 'skillTree'
  | 'characterSheet'
  | 'settingsAccount'
  | 'settingsOverlay'
  | null;

const MODAL_USAGE_EVENTS: Partial<Record<Exclude<ActiveModal, null>, string>> = {
  catalog: 'modal_catalog',
  characterSheet: 'modal_character_sheet',
  currency: 'modal_currency_exchange',
  savedSets: 'modal_saved_sets',
  settingsAccount: 'modal_settings',
  settingsOverlay: 'modal_settings',
  skillTree: 'modal_skill_tree',
  paste: 'modal_paste_item',
};

interface AppStoreState {
  theme: AppTheme;
  opacity: number;
  hotkey: string;
  captureHotkey: string;
  gggUsername: string | null;
  clientLogActive: boolean;
  lastZone: string | null;
  viewMode: 'desktop' | 'overlay';
  activeModal: ActiveModal;
  statusMsg: string | null;
  errorMsg: string | null;

  setTheme: (theme: AppTheme) => void;
  setOpacity: (opacity: number) => void;
  setHotkey: (hotkey: string) => void;
  setCaptureHotkey: (captureHotkey: string) => void;
  setGggUsername: (username: string | null) => void;
  setClientLogActive: (active: boolean) => void;
  setLastZone: (zone: string | null) => void;
  setViewMode: (mode: 'desktop' | 'overlay') => void;
  openModal: (modal: Exclude<ActiveModal, null>) => void;
  closeModal: () => void;
  notify: (msg: string) => void;
  notifyError: (msg: string) => void;
  clearMessages: () => void;
}

export const useAppStore = create<AppStoreState>((set) => ({
  theme: getStoredTheme(),
  opacity: getStoredOpacity(),
  hotkey: getStoredHotkey(),
  captureHotkey: getStoredCaptureHotkey(),
  gggUsername: getStoredGggUsername(),
  clientLogActive: false,
  lastZone: null,
  viewMode: 'desktop',
  activeModal: null,
  statusMsg: null,
  errorMsg: null,

  setTheme: (theme) => {
    setStoredTheme(theme);
    set({ theme });
  },
  setOpacity: (opacity) => {
    setStoredOpacity(opacity);
    set({ opacity });
  },
  setHotkey: (hotkey) => {
    setStoredHotkey(hotkey);
    set({ hotkey });
  },
  setCaptureHotkey: (captureHotkey) => {
    setStoredCaptureHotkey(captureHotkey);
    set({ captureHotkey });
  },
  setGggUsername: (gggUsername) => set({ gggUsername }),
  setClientLogActive: (clientLogActive) => set({ clientLogActive }),
  setLastZone: (lastZone) => set({ lastZone }),
  setViewMode: (viewMode) => set({ viewMode }),

  openModal: (modal) => {
    const usageEvent = MODAL_USAGE_EVENTS[modal];
    if (usageEvent) trackUsage(usageEvent);
    set({ activeModal: modal });
  },
  closeModal: () => set({ activeModal: null }),

  notify: (msg) => set({ errorMsg: null, statusMsg: msg }),
  notifyError: (msg) => {
    logEvent('ERROR', 'app.notifyError', msg);
    set({ statusMsg: null, errorMsg: msg });
  },
  clearMessages: () => set({ statusMsg: null, errorMsg: null }),
}));
