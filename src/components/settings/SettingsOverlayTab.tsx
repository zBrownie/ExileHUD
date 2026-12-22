import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { invoke } from '@tauri-apps/api/core';
import {
  Activity,
  Download,
  FileText,
  FolderOpen,
  Globe,
  Keyboard,
  Moon,
  Sliders,
  Sun,
} from 'lucide-react';
import { getActiveLocale, setAppLocale, SupportedLocale } from '../../i18n';
import {
  exportDiagnostics,
  getTelemetryStatus,
  openLogsFolder,
  setTelemetryOptIn,
} from '../../lib/observability';
import { useAppStore } from '../../stores/useAppStore';

function formatKeyboardEvent(e: React.KeyboardEvent<HTMLInputElement>): string | null {
  const ignored = ['Control', 'Shift', 'Alt', 'Meta'];
  if (ignored.includes(e.key)) return null;

  const parts: string[] = [];
  if (e.ctrlKey) parts.push('Ctrl');
  if (e.altKey) parts.push('Alt');
  if (e.shiftKey) parts.push('Shift');

  let key = e.key;
  if (key === ' ') key = 'Space';
  else if (key.length === 1) key = key.toUpperCase();
  else if (/^F\d{1,2}$/i.test(key)) key = key.toUpperCase();
  else if (['Tab', 'Insert', 'Home', 'End'].includes(key)) {
    // keep as-is
  } else {
    return null;
  }

  parts.push(key);
  return parts.join('+');
}

interface SettingsOverlayTabProps {
  onFeedback: (msg: string | null) => void;
  onError: (msg: string | null) => void;
}

export function SettingsOverlayTab({ onFeedback, onError }: SettingsOverlayTabProps) {
  const { t } = useTranslation();
  const activeLocale = getActiveLocale();
  const theme = useAppStore((s) => s.theme);
  const opacity = useAppStore((s) => s.opacity);
  const hotkey = useAppStore((s) => s.hotkey);
  const captureHotkey = useAppStore((s) => s.captureHotkey);
  const setTheme = useAppStore((s) => s.setTheme);
  const setOpacity = useAppStore((s) => s.setOpacity);
  const setHotkey = useAppStore((s) => s.setHotkey);
  const setCaptureHotkey = useAppStore((s) => s.setCaptureHotkey);
  const setClientLogActive = useAppStore((s) => s.setClientLogActive);

  const [draftHotkey, setDraftHotkey] = useState(hotkey);
  const [recordingHotkey, setRecordingHotkey] = useState(false);
  const [draftCaptureHotkey, setDraftCaptureHotkey] = useState(captureHotkey);
  const [recordingCaptureHotkey, setRecordingCaptureHotkey] = useState(false);
  const [clientLogPath, setClientLogPath] = useState('');
  const [telemetryEnabled, setTelemetryEnabled] = useState(false);

  useEffect(() => {
    invoke<{ active: boolean; path?: string }>('get_client_log_status')
      .then((res) => {
        if (res.path) setClientLogPath(res.path);
      })
      .catch(() => {});

    getTelemetryStatus()
      .then((res) => setTelemetryEnabled(res.enabled))
      .catch(() => {});
  }, []);

  async function handleApplyHotkey() {
    onError(null);
    onFeedback(null);
    try {
      const applied = await invoke<string>('update_global_shortcut', {
        shortcutStr: draftHotkey,
      });
      setHotkey(applied);
      onFeedback(t('settings.overlayTab.hotkeyUpdated', { shortcut: applied }));
    } catch (err) {
      onError(err instanceof Error ? err.message : String(err));
    }
  }

  async function handleApplyCaptureHotkey() {
    onError(null);
    onFeedback(null);
    try {
      const applied = await invoke<string>('update_capture_shortcut', {
        shortcutStr: draftCaptureHotkey,
      });
      setCaptureHotkey(applied);
      onFeedback(t('settings.overlayTab.captureHotkeyUpdated', { shortcut: applied }));
    } catch (err) {
      onError(err instanceof Error ? err.message : String(err));
    }
  }

  async function handleApplyClientLogPath() {
    onError(null);
    onFeedback(null);
    try {
      const res = await invoke<{ active: boolean; path?: string }>('set_client_log_path', {
        path: clientLogPath,
      });
      setClientLogActive(res.active);
      onFeedback(t('settings.overlayTab.clientLogUpdated'));
    } catch (err) {
      onError(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <div className="settings-stack">
      <div className="settings-group">
        <div className="settings-item settings-item-inline">
          <div className="card-header">
            <Globe size={15} />
            <span>{t('settings.language.label')}</span>
          </div>
          <div className="segmented-control">
            {(['pt-BR', 'en-US'] as SupportedLocale[]).map((loc) => (
              <button
                key={loc}
                className={`segmented-btn ${activeLocale === loc ? 'active' : ''}`}
                onClick={() => void setAppLocale(loc)}
              >
                {loc === 'pt-BR' ? t('settings.language.ptBR') : t('settings.language.enUS')}
              </button>
            ))}
          </div>
        </div>

        <div className="settings-item settings-item-inline">
          <div className="card-header">
            {theme === 'dark' ? <Moon size={15} /> : <Sun size={15} />}
            <span>{t('settings.theme.label')}</span>
          </div>
          <div className="segmented-control">
            <button
              className={`segmented-btn ${theme === 'dark' ? 'active' : ''}`}
              onClick={() => setTheme('dark')}
            >
              <Moon size={12} /> {t('settings.theme.dark')}
            </button>
            <button
              className={`segmented-btn ${theme === 'light' ? 'active' : ''}`}
              onClick={() => setTheme('light')}
            >
              <Sun size={12} /> {t('settings.theme.light')}
            </button>
          </div>
        </div>

        <div className="settings-item">
          <div className="card-header-between">
            <div className="card-header">
              <Sliders size={15} />
              <span>
                {t('settings.overlayTab.opacityLabel', { percent: Math.round(opacity * 100) })}
              </span>
            </div>
            <span className="setting-value-mono">{Math.round(opacity * 100)}%</span>
          </div>
          <input
            type="range"
            className="full-range"
            min={0.55}
            max={1}
            step={0.05}
            value={opacity}
            onChange={(e) => setOpacity(Number(e.target.value))}
          />
        </div>
      </div>

      <div className="settings-group">
        <div className="settings-item">
          <div className="card-header">
            <Keyboard size={15} />
            <span>{t('settings.overlayTab.toggleHotkeyLabel')}</span>
          </div>
          <div className="oauth-row">
            <input
              type="text"
              readOnly
              className={`hotkey-input ${recordingHotkey ? 'recording' : ''}`}
              value={recordingHotkey ? t('settings.overlayTab.pressCombo') : draftHotkey}
              onFocus={() => setRecordingHotkey(true)}
              onBlur={() => setRecordingHotkey(false)}
              onKeyDown={(e) => {
                e.preventDefault();
                const combo = formatKeyboardEvent(e);
                if (combo) {
                  setDraftHotkey(combo);
                  setRecordingHotkey(false);
                }
              }}
              title={t('settings.overlayTab.toggleHotkeyTitle')}
            />
            <button className="btn btn-secondary" onClick={handleApplyHotkey}>
              {t('settings.overlayTab.applyShortcut')}
            </button>
          </div>
          <div className="setting-hint">{t('settings.overlayTab.toggleHotkeyHint')}</div>
        </div>

        <div className="settings-item">
          <div className="card-header">
            <Keyboard size={15} />
            <span>{t('settings.overlayTab.captureHotkeyLabel')}</span>
          </div>
          <div className="oauth-row">
            <input
              type="text"
              readOnly
              className={`hotkey-input ${recordingCaptureHotkey ? 'recording' : ''}`}
              value={
                recordingCaptureHotkey
                  ? t('settings.overlayTab.pressCombo')
                  : draftCaptureHotkey
              }
              onFocus={() => setRecordingCaptureHotkey(true)}
              onBlur={() => setRecordingCaptureHotkey(false)}
              onKeyDown={(e) => {
                e.preventDefault();
                const combo = formatKeyboardEvent(e);
                if (combo) {
                  setDraftCaptureHotkey(combo);
                  setRecordingCaptureHotkey(false);
                }
              }}
              title={t('settings.overlayTab.captureHotkeyTitle')}
            />
            <button className="btn btn-secondary" onClick={handleApplyCaptureHotkey}>
              {t('settings.overlayTab.applyShortcut')}
            </button>
          </div>
          <div className="setting-hint">{t('settings.overlayTab.captureHotkeyHint')}</div>
        </div>
      </div>

      <div className="settings-group">
        <div className="settings-item">
          <div className="card-header">
            <FileText size={15} />
            <span>{t('settings.overlayTab.clientLogLabel')}</span>
          </div>
          <div className="oauth-row">
            <input
              type="text"
              className="hotkey-input"
              placeholder="C:\...\Path of Exile 2\logs\Client.txt"
              value={clientLogPath}
              onChange={(e) => setClientLogPath(e.target.value)}
            />
            <button className="btn btn-secondary" onClick={handleApplyClientLogPath}>
              {t('settings.overlayTab.savePath')}
            </button>
          </div>
        </div>
      </div>

      <div className="settings-group">
        <div className="settings-item">
          <div className="card-header">
            <Activity size={15} />
            <span>{t('observability.sectionTitle')}</span>
          </div>
          <div className="oauth-row">
            <button
              className="btn btn-secondary"
              onClick={async () => {
                onError(null);
                try {
                  const res = await exportDiagnostics();
                  onFeedback(
                    t('observability.exportSuccess', {
                      count: res.lineCount,
                      path: res.path,
                    })
                  );
                } catch (err) {
                  onError(err instanceof Error ? err.message : String(err));
                }
              }}
            >
              <Download size={14} /> {t('observability.exportDiagnostics')}
            </button>
            <button
              className="btn btn-secondary"
              onClick={() => {
                openLogsFolder().catch((err) =>
                  onError(err instanceof Error ? err.message : String(err))
                );
              }}
            >
              <FolderOpen size={14} /> {t('observability.openLogsFolder')}
            </button>
          </div>
        </div>

        <div className="settings-item settings-item-inline">
          <label
            htmlFor="telemetry-opt-in"
            style={{ display: 'flex', flexDirection: 'column', gap: '4px', cursor: 'pointer' }}
          >
            <span>{t('observability.telemetryLabel')}</span>
            <span className="setting-hint">{t('observability.telemetryHint')}</span>
          </label>
          <input
            id="telemetry-opt-in"
            type="checkbox"
            checked={telemetryEnabled}
            onChange={async (e) => {
              const next = e.target.checked;
              const saved = await setTelemetryOptIn(next);
              setTelemetryEnabled(saved);
              onFeedback(
                saved
                  ? t('observability.telemetryEnabledFeedback')
                  : t('observability.telemetryDisabledFeedback')
              );
            }}
          />
        </div>
      </div>
    </div>
  );
}
