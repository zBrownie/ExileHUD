import { useEffect, useRef } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import i18n from '../i18n';
import { fetchGggCharacterBuild, getGggAuthStatus } from '../lib/gggApi';
import {
  DEFAULT_CAPTURE_HOTKEY,
  DEFAULT_HOTKEY,
  getStoredCaptureHotkey,
  getStoredGggActiveCharacter,
  getStoredGggClientId,
  getStoredHotkey,
  purgeLegacyGggToken,
} from '../lib/storage';
import { CharacterBuild } from '../types/poe';

interface UseTauriEventsOptions {
  displayUserLabel: string;
  onClientLogStatus: (active: boolean) => void;
  onZoneEntered: (zone: string) => void;
  onBuildSynced: (build: CharacterBuild, statusMsg: string) => void;
  onViewModeChanged: (mode: 'desktop' | 'overlay') => void;
  onRawItemCaptured: (rawText: string) => void;
  onError: (msg: string) => void;
}

export function useTauriEvents({
  displayUserLabel,
  onClientLogStatus,
  onZoneEntered,
  onBuildSynced,
  onViewModeChanged,
  onRawItemCaptured,
  onError,
}: UseTauriEventsOptions) {
  const lastSyncRef = useRef<number>(0);
  const callbacksRef = useRef({
    onClientLogStatus,
    onZoneEntered,
    onBuildSynced,
    onViewModeChanged,
    onRawItemCaptured,
    onError,
  });

  useEffect(() => {
    callbacksRef.current = {
      onClientLogStatus,
      onZoneEntered,
      onBuildSynced,
      onViewModeChanged,
      onRawItemCaptured,
      onError,
    };
  });

  useEffect(() => {
    invoke('update_tray_user', { userLabel: displayUserLabel }).catch(() => {});
  }, [displayUserLabel]);

  useEffect(() => {
    let cancelled = false;
    // Purge any legacy plaintext token stored in localStorage
    purgeLegacyGggToken();

    const savedHotkey = getStoredHotkey();
    if (savedHotkey !== DEFAULT_HOTKEY) {
      invoke('update_global_shortcut', { shortcutStr: savedHotkey }).catch((err) => {
        if (!cancelled && typeof err === 'string') callbacksRef.current.onError(err);
      });
    }

    const savedCaptureHotkey = getStoredCaptureHotkey();
    if (savedCaptureHotkey !== DEFAULT_CAPTURE_HOTKEY) {
      invoke('update_capture_shortcut', { shortcutStr: savedCaptureHotkey }).catch((err) => {
        if (!cancelled && typeof err === 'string') callbacksRef.current.onError(err);
      });
    }

    invoke<{ active: boolean; path?: string }>('get_client_log_status')
      .then((res) => {
        if (!cancelled) callbacksRef.current.onClientLogStatus(res.active);
      })
      .catch(() => {
        if (!cancelled) callbacksRef.current.onClientLogStatus(false);
      });

    const unlisteners: Array<() => void> = [];
    const registerListener = <T,>(
      eventName: string,
      handler: (event: { payload: T }) => void
    ) => {
      listen<T>(eventName, handler)
        .then((fn) => {
          if (cancelled) {
            fn();
          } else {
            unlisteners.push(fn);
          }
        })
        .catch(() => {});
    };

    registerListener<{ zone: string }>('poe2-zone-entered', (event) => {
      const zone = event.payload.zone;
      callbacksRef.current.onZoneEntered(zone);

      const clientId = getStoredGggClientId();
      const charName = getStoredGggActiveCharacter();
      const now = Date.now();

      if (clientId && charName && now - lastSyncRef.current > 15_000) {
        lastSyncRef.current = now;
        getGggAuthStatus()
          .then((status) => {
            if (!status.authenticated) return;
            return fetchGggCharacterBuild(clientId, charName).then((updated) => {
              if (!cancelled) {
                callbacksRef.current.onBuildSynced(
                  updated,
                  i18n.t('app.messages.autoSyncUpdated', { zone, name: updated.name })
                );
              }
            });
          })
          .catch(() => {});
      }
    });

    registerListener<string>('exilehud-mode-changed', (event) => {
      callbacksRef.current.onViewModeChanged(event.payload === 'overlay' ? 'overlay' : 'desktop');
    });

    registerListener<string>('exilehud-item-captured', (event) => {
      callbacksRef.current.onRawItemCaptured(event.payload);
    });

    return () => {
      cancelled = true;
      unlisteners.forEach((fn) => fn());
    };
  }, []);
}
