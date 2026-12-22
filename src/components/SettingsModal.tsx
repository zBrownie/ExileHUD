import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { invoke } from '@tauri-apps/api/core';
import {
  FolderOpen,
  HelpCircle,
  KeyRound,
  Loader2,
  LogIn,
  LogOut,
  Sliders,
  UserCheck,
  X,
} from 'lucide-react';
import {
  fetchGggCharacterBuild,
  fetchGggCharacters,
  getGggAuthStatus,
  GggCharacterSummary,
  logoutGgg,
  startGggOAuth,
} from '../lib/gggApi';
import { trackUsage } from '../lib/observability';
import { parsePob2Xml } from '../lib/pobParser';
import {
  clearGggSessionStorage,
  getStoredGggClientId,
  getStoredGggUsername,
  setStoredGggActiveCharacter,
  setStoredGggClientId,
  setStoredGggUsername,
} from '../lib/storage';
import { CharacterBuild } from '../types/poe';
import { SettingsOverlayTab } from './settings/SettingsOverlayTab';

interface LocalPobBuildInfo {
  name: string;
  path: string;
}

interface SettingsModalProps {
  initialTab?: 'account' | 'overlay';
  onUserChanged: (username: string | null) => void;
  onClose: () => void;
  onBuildLoaded: (build: CharacterBuild, message: string) => void;
}

export function SettingsModal({
  initialTab = 'account',
  onUserChanged,
  onClose,
  onBuildLoaded,
}: SettingsModalProps) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<'account' | 'overlay'>(initialTab);
  const [clientId, setClientId] = useState(() => getStoredGggClientId());
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [username, setUsername] = useState<string | null>(() => getStoredGggUsername());
  const [characters, setCharacters] = useState<GggCharacterSummary[]>([]);
  const [localBuilds, setLocalBuilds] = useState<LocalPobBuildInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getGggAuthStatus()
      .then((res) => setIsAuthenticated(res.authenticated))
      .catch(() => setIsAuthenticated(false));

    invoke<LocalPobBuildInfo[]>('list_local_pob_builds')
      .then(setLocalBuilds)
      .catch(() => setLocalBuilds([]));
  }, []);

  async function handleLogin() {
    setError(null);
    setFeedback(null);
    setLoading(true);
    try {
      setStoredGggClientId(clientId);
      const sessionRes = await startGggOAuth(clientId.trim());
      setIsAuthenticated(sessionRes.authenticated);
      if (sessionRes.username) {
        setUsername(sessionRes.username);
        setStoredGggUsername(sessionRes.username);
        onUserChanged(sessionRes.username);
      }
      const chars = await fetchGggCharacters(clientId.trim());
      setCharacters(chars);
      setFeedback(t('settings.account.loginSuccess'));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    await logoutGgg().catch(() => {});
    clearGggSessionStorage();
    setIsAuthenticated(false);
    setUsername(null);
    setCharacters([]);
    onUserChanged(null);
    setFeedback(t('settings.account.logoutSuccess'));
  }

  async function handleRefreshCharacters() {
    if (!isAuthenticated || !clientId.trim()) return;
    setError(null);
    setLoading(true);
    try {
      const chars = await fetchGggCharacters(clientId.trim());
      setCharacters(chars);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleSelectCharacter(charName: string) {
    setError(null);
    setLoading(true);
    try {
      setStoredGggActiveCharacter(charName);
      const build = await fetchGggCharacterBuild(clientId.trim(), charName);
      trackUsage('ggg_character_synced');
      onBuildLoaded(build, t('settings.account.characterLoaded', { name: build.name }));
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleLoadLocalPob(info: LocalPobBuildInfo) {
    setError(null);
    setLoading(true);
    try {
      const xml = await invoke<string>('read_local_pob_build', { path: info.path });
      const build = parsePob2Xml(xml);
      build.name = info.name;
      trackUsage('pob_import_xml');
      onBuildLoaded(build, t('settings.account.localPobLoaded', { name: info.name }));
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>{t('settings.title')}</span>
          <button className="icon-btn" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <div className="settings-tabs">
          <button
            className={`tab-btn ${tab === 'account' ? 'active' : ''}`}
            onClick={() => setTab('account')}
          >
            <UserCheck size={14} /> {t('settings.tabs.account')}
          </button>
          <button
            className={`tab-btn ${tab === 'overlay' ? 'active' : ''}`}
            onClick={() => setTab('overlay')}
          >
            <Sliders size={14} /> {t('settings.tabs.overlay')}
          </button>
        </div>

        {error && <div className="banner error">{error}</div>}
        {feedback && <div className="banner info">{feedback}</div>}

        {tab === 'account' ? (
          <>
            <div className="oauth-section">
              <div className="card-header-between">
                <div className="card-header">
                  <KeyRound size={15} />
                  <span>{t('settings.account.oauthTitle')}</span>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => setHelpOpen(true)}
                    title={t('settings.account.clientIdHelpTitle')}
                  >
                    <HelpCircle size={14} />
                  </button>
                </div>
                {username && (
                  <span className="tag-pill">
                    {t('settings.account.loggedInAs', { username })}
                  </span>
                )}
              </div>

              <div className="oauth-row">
                <input
                  type="text"
                  placeholder={t('settings.account.clientIdPlaceholder')}
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                />
                <button className="btn btn-primary" onClick={handleLogin} disabled={loading}>
                  {loading ? <Loader2 size={14} className="spin" /> : <LogIn size={14} />}
                  {isAuthenticated
                    ? t('settings.account.reconnect')
                    : t('settings.account.loginWithGgg')}
                </button>
                {isAuthenticated && (
                  <>
                    <button
                      className="btn btn-secondary"
                      onClick={handleRefreshCharacters}
                      disabled={loading}
                    >
                      {t('settings.account.characters')}
                    </button>
                    <button
                      className="btn btn-reset"
                      onClick={handleLogout}
                      title={t('settings.account.disconnectTitle')}
                    >
                      <LogOut size={13} />
                    </button>
                  </>
                )}
              </div>

              {characters.length > 0 && (
                <div className="char-picker">
                  {characters.map((c) => (
                    <button
                      key={c.id}
                      className="catalog-row"
                      onClick={() => handleSelectCharacter(c.name)}
                    >
                      <div>
                        <div className="catalog-name rarity-unique">{c.name}</div>
                        <div className="catalog-sub">
                          Lv {c.level} {c.class} • {c.league ?? c.realm}
                        </div>
                      </div>
                      <span className="tag-pill">{t('settings.account.loadChar')}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="oauth-section">
              <div className="card-header">
                <FolderOpen size={15} />
                <span>{t('settings.account.localPobTitle', { count: localBuilds.length })}</span>
              </div>
              {localBuilds.length === 0 ? (
                <div className="empty-state">{t('settings.account.noLocalPob')}</div>
              ) : (
                <div className="catalog-list">
                  {localBuilds.map((b) => (
                    <button
                      key={b.path}
                      className="catalog-row"
                      onClick={() => handleLoadLocalPob(b)}
                    >
                      <div className="catalog-name">{b.name}</div>
                      <span className="tag-pill">Abrir XML</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </>
        ) : (
          <SettingsOverlayTab onFeedback={setFeedback} onError={setError} />
        )}
      </div>

      {helpOpen && (
        <div className="modal-backdrop" onClick={() => setHelpOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span>{t('settings.help.title')}</span>
              <button className="icon-btn" onClick={() => setHelpOpen(false)}>
                <X size={15} />
              </button>
            </div>

            <div className="help-body">
              <p>{t('settings.help.intro')}</p>

              <div className="help-block">
                <div className="help-title">{t('settings.help.step1Title')}</div>
                <p>{t('settings.help.step1Body')}</p>
                <code className="help-code mono">http://127.0.0.1:48921/callback</code>
              </div>

              <div className="help-block">
                <div className="help-title">{t('settings.help.step2Title')}</div>
                <p>{t('settings.help.step2Body')}</p>
              </div>

              <div className="help-block">
                <div className="help-title">{t('settings.help.step3Title')}</div>
                <p>{t('settings.help.step3Body')}</p>
              </div>
            </div>

            <div className="modal-actions">
              <button className="btn btn-primary" onClick={() => setHelpOpen(false)}>
                {t('common.understood')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
