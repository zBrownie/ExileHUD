import { lazy, Suspense, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { invoke } from '@tauri-apps/api/core';
import { readText } from '@tauri-apps/plugin-clipboard-manager';
import { getActiveLocale } from './i18n';
import { trackUsage } from './lib/observability';
import {
  Bookmark,
  BookOpen,
  Check,
  ClipboardPaste,
  Coins,
  EyeOff,
  GitFork,
  Layers,
  Maximize2,
  Minimize2,
  Minus,
  Moon,
  RotateCcw,
  Save,
  Settings,
  Sun,
  Upload,
  User,
  X,
} from 'lucide-react';
import { EquipmentPaperdoll } from './components/EquipmentPaperdoll';
import { AppLogo } from './components/AppLogo';
import { InGameOverlay } from './components/InGameOverlay';
import { ItemDetails } from './components/ItemDetails';
import { ModAdder } from './components/ModAdder';
import { ItemIcon } from './components/ItemIcon';

const CatalogModal = lazy(() =>
  import('./components/CatalogModal').then((m) => ({ default: m.CatalogModal }))
);
const CharacterSheetModal = lazy(() =>
  import('./components/CharacterSheetModal').then((m) => ({ default: m.CharacterSheetModal }))
);
const CurrencyExchangeModal = lazy(() =>
  import('./components/CurrencyExchangeModal').then((m) => ({ default: m.CurrencyExchangeModal }))
);
const SavedSetsModal = lazy(() =>
  import('./components/SavedSetsModal').then((m) => ({ default: m.SavedSetsModal }))
);
const SettingsModal = lazy(() =>
  import('./components/SettingsModal').then((m) => ({ default: m.SettingsModal }))
);
const SkillTreeModal = lazy(() =>
  import('./components/SkillTreeModal').then((m) => ({ default: m.SkillTreeModal }))
);
import { useTauriEvents } from './hooks/useTauriEvents';
import { useWindowControls } from './hooks/useWindowControls';
import { CatalogItemEntry } from './lib/itemCatalog';
import { parsePoe2Item, resolveCapturedItem } from './lib/itemParser';
import { buildEffectiveEquipmentSnapshot } from './lib/itemSets';
import { parsePob2Code } from './lib/pobParser';
import { createSampleBuild } from './lib/sampleData';
import {
  getStoredGggUsername,
} from './lib/storage';
import { useAppStore } from './stores/useAppStore';
import { useBuildStats, useBuildStore } from './stores/useBuildStore';
import {
  AppTheme,
  EquipSlot,
  ParsedItem,
} from './types/poe';
import './App.css';

export type { AppTheme };

export function App() {
  const { t } = useTranslation();
  const theme = useAppStore((s) => s.theme);
  const opacity = useAppStore((s) => s.opacity);
  const hotkey = useAppStore((s) => s.hotkey);
  const gggUsername = useAppStore((s) => s.gggUsername);
  const clientLogActive = useAppStore((s) => s.clientLogActive);
  const lastZone = useAppStore((s) => s.lastZone);
  const viewMode = useAppStore((s) => s.viewMode);
  const activeModal = useAppStore((s) => s.activeModal);
  const statusMsg = useAppStore((s) => s.statusMsg);
  const errorMsg = useAppStore((s) => s.errorMsg);
  const setTheme = useAppStore((s) => s.setTheme);
  const setGggUsername = useAppStore((s) => s.setGggUsername);
  const setClientLogActive = useAppStore((s) => s.setClientLogActive);
  const setLastZone = useAppStore((s) => s.setLastZone);
  const setViewMode = useAppStore((s) => s.setViewMode);
  const openModal = useAppStore((s) => s.openModal);
  const closeModal = useAppStore((s) => s.closeModal);
  const notify = useAppStore((s) => s.notify);
  const notifyError = useAppStore((s) => s.notifyError);
  const clearMessages = useAppStore((s) => s.clearMessages);

  const [pendingSlotChoice, setPendingSlotChoice] = useState<{
    item: ParsedItem;
    slots: EquipSlot[];
  } | null>(null);
  const build = useBuildStore((s) => s.build);
  const selectedSlot = useBuildStore((s) => s.selectedSlot);
  const testOverrides = useBuildStore((s) => s.testOverrides);
  const setSelectedSlot = useBuildStore((s) => s.setSelectedSlot);
  const loadImportedBuild = useBuildStore((s) => s.loadImportedBuild);
  const ensureSkillTreeLoaded = useBuildStore((s) => s.ensureSkillTreeLoaded);
  const setTestOverride = useBuildStore((s) => s.setTestOverride);
  const resetTestSlot = useBuildStore((s) => s.resetTestSlot);
  const unequipSlot = useBuildStore((s) => s.unequipSlot);
  const applyTestSlotToBase = useBuildStore((s) => s.applyTestSlotToBase);
  const applyAllTestOverridesToBase = useBuildStore((s) => s.applyAllTestOverridesToBase);
  const addModToCandidateStore = useBuildStore((s) => s.addModToCandidate);
  const removeModFromCandidateStore = useBuildStore((s) => s.removeModFromCandidate);
  const saveCurrentSet = useBuildStore((s) => s.saveCurrentSet);
  const applySavedSetAsBase = useBuildStore((s) => s.applySavedSetAsBase);
  const loadSavedSetToCompare = useBuildStore((s) => s.loadSavedSetToCompare);
  const { previewStats, deltas, deltaByKey } = useBuildStats();

  useEffect(() => {
    void ensureSkillTreeLoaded();
  }, [ensureSkillTreeLoaded]);

  const [pobInput, setPobInput] = useState('');
  const [saveSetName, setSaveSetName] = useState('');
  const [manualItemText, setManualItemText] = useState('');

  useEffect(() => {
    if (activeModal === 'saveSet') {
      const nowLabel = new Date().toLocaleString(getActiveLocale(), {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
      setSaveSetName(`Set ${nowLabel}`);
    }
  }, [activeModal]);

  const displayUserLabel = gggUsername ? `${gggUsername} (${build.name})` : build.name;

  useTauriEvents({
    displayUserLabel,
    onClientLogStatus: setClientLogActive,
    onZoneEntered: setLastZone,
    onBuildSynced: (updated, msg) => {
      loadImportedBuild(updated);
      notify(msg);
    },
    onViewModeChanged: (mode) => {
      setViewMode(mode);
      trackUsage(mode === 'overlay' ? 'overlay_mode_enabled' : 'desktop_mode_enabled');
    },
    onRawItemCaptured: (rawText) => {
      importRawItemText(rawText, 'hotkey');
    },
    onError: notifyError,
  });

  const {
    isMaximized,
    handleSwitchMode,
    handleHideWindow,
    handleCloseWindow,
    handleMinimizeWindow,
    handleToggleMaximize,
  } = useWindowControls({
    onViewModeChange: setViewMode,
    onError: notifyError,
    hideOutsideTauriMessage: t('app.messages.hideWindowOutsideTauri'),
  });

  const equippedItem = build.equipment[selectedSlot] ?? null;
  const activeTestItem = testOverrides[selectedSlot] ?? equippedItem;
  const isSlotModified = Boolean(testOverrides[selectedSlot]);
  const modifiedSlotCount = Object.keys(testOverrides).length;

  function importRawItemText(
    rawText: string,
    source: 'hotkey' | 'clipboard' | 'manual'
  ): boolean {
    const resolved = resolveCapturedItem(rawText, selectedSlot);
    if (resolved.status === 'invalid') {
      if (source === 'clipboard') notifyError(t('app.messages.clipboardInvalid'));
      else if (source === 'manual') notifyError(t('app.messages.manualItemError'));
      return false;
    }

    const eventBySource = {
      hotkey: 'item_captured_hotkey',
      clipboard: 'item_captured_clipboard',
      manual: 'item_captured_manual',
    } as const;
    trackUsage(eventBySource[source]);

    if (resolved.status === 'ambiguous') {
      setPendingSlotChoice({ item: resolved.item, slots: resolved.slots });
      return true;
    }

    setTestOverride(resolved.slot, resolved.item);
    const msgKey =
      source === 'hotkey' ? 'app.messages.itemCaptured' : 'app.messages.itemLoadedSim';
    notify(t(msgKey, { name: resolved.item.name, slot: resolved.slot }));
    return true;
  }

  async function handleReadClipboard() {
    try {
      let text = '';
      try {
        text = await readText();
      } catch {
        text = await navigator.clipboard.readText();
      }
      if (!text || !text.trim()) {
        notifyError(t('app.messages.clipboardEmpty'));
        return;
      }
      importRawItemText(text, 'clipboard');
    } catch (err) {
      notifyError(t('app.messages.clipboardReadError', { error: String(err) }));
    }
  }

  function handleImportPob() {
    if (!pobInput.trim()) {
      notifyError(t('app.messages.pobEmpty'));
      return;
    }
    try {
      const imported = parsePob2Code(pobInput);
      loadImportedBuild(imported);
      setPobInput('');
      trackUsage('pob_import_base64');
      notify(t('app.messages.pobImported', { name: imported.name }));
    } catch (err) {
      notifyError(
        t('app.messages.pobDecodeError', {
          error: err instanceof Error ? err.message : String(err),
        })
      );
    }
  }

  function handleParseManualItem() {
    if (importRawItemText(manualItemText, 'manual')) {
      closeModal();
      setManualItemText('');
    }
  }

  function handleResetSlot(slot: EquipSlot) {
    resetTestSlot(slot);
    notify(t('app.messages.slotRestored', { slot }));
  }

  function handleApplySlotToBase(slot: EquipSlot) {
    applyTestSlotToBase(slot);
    notify(t('app.messages.slotAppliedToBase', { slot }));
  }

  function handleApplyAllToBase() {
    const count = applyAllTestOverridesToBase();
    if (count > 0) {
      notify(t('app.messages.allAppliedToBase', { count }));
    }
  }

  function addModToCandidate(rawText: string): boolean {
    return addModToCandidateStore(selectedSlot, rawText);
  }

  function handleRemoveModFromCandidate(index: number) {
    removeModFromCandidateStore(selectedSlot, index);
  }

  function renderDeltaInline(key: string, unit = '') {
    const diff = deltaByKey.get(key);
    if (!diff) return null;
    const positive = diff > 0;
    return (
      <span className={`delta-inline ${positive ? 'pos' : 'neg'}`}>
        {positive ? `+${diff}${unit}` : `${diff}${unit}`}
      </span>
    );
  }

  function handleConfirmSaveSet() {
    const saved = saveCurrentSet(saveSetName, previewStats, getActiveLocale());
    closeModal();
    setSaveSetName('');
    trackUsage('item_set_saved');
    notify(
      t('app.messages.setSaved', {
        name: saved.name,
        count: Object.keys(saved.items).length,
      })
    );
  }

  function handleApplySavedSetAsBase(savedSet: Parameters<typeof applySavedSetAsBase>[0]) {
    applySavedSetAsBase(savedSet);
    closeModal();
    notify(t('app.messages.setAppliedAsBase', { name: savedSet.name }));
  }

  function handleLoadSavedSetToCompare(savedSet: Parameters<typeof loadSavedSetToCompare>[0]) {
    loadSavedSetToCompare(savedSet);
    closeModal();
    notify(t('app.messages.setLoadedToCompare', { name: savedSet.name }));
  }

  async function handleOpenBuildsBrowser() {
    try {
      await invoke('open_builds_browser');
      trackUsage('builds_browser_opened');
    } catch (err) {
      notifyError(t('app.messages.mobalyticsOpenError', { error: String(err) }));
    }
  }

  return (
    <div
      className={viewMode === 'overlay' ? 'overlay-root steam-mode' : 'overlay-root'}
      data-theme={theme}
      data-maximized={viewMode === 'desktop' && isMaximized ? 'true' : 'false'}
      style={{ '--overlay-opacity': opacity } as React.CSSProperties}
    >
      {viewMode === 'overlay' ? (
        <InGameOverlay
          hasPendingSlotChoice={Boolean(pendingSlotChoice)}
          onReadClipboard={handleReadClipboard}
          onOpenBuildsBrowser={handleOpenBuildsBrowser}
          onReturnToDesktop={() => handleSwitchMode('desktop')}
          onHideOverlay={handleHideWindow}
        />
      ) : (
        <>
          {/* Frameless Draggable Titlebar */}
          <header
            className="titlebar"
            data-tauri-drag-region
            onDoubleClick={(e) => {
              if ((e.target as HTMLElement).closest('button, input, select')) return;
              handleToggleMaximize();
            }}
          >
            <div className="titlebar-left" data-tauri-drag-region>
              <AppLogo size={18} className="brand-logo" />
              <span
                className={`status-dot ${clientLogActive ? 'online' : ''}`}
                title={
                  clientLogActive
                    ? t('app.titlebar.autoSyncActive')
                    : t('app.titlebar.clientLogOffline')
                }
              />
              <span className="brand">ExileHUD</span>
              <span className="title-sep">•</span>
              <span className="user-caption">{displayUserLabel}</span>
            </div>

            <div className="titlebar-right">
              <button
                className="btn btn-sm"
                onClick={() => handleSwitchMode('overlay')}
                title={t('app.titlebar.enterOverlay', { hotkey })}
              >
                <Layers size={13} />
                {t('app.titlebar.inGameMode')}
              </button>
              <span className="keycap" title={t('app.titlebar.globalShortcut')}>
                {hotkey}
              </span>
              <span className="sync-caption">
                {clientLogActive
                  ? `${t('app.titlebar.autoSync')}${lastZone ? `: ${lastZone}` : ''}`
                  : t('app.titlebar.logOffline')}
              </span>
              <button
                className="icon-btn"
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                title={
                  theme === 'dark'
                    ? t('app.titlebar.switchToLight')
                    : t('app.titlebar.switchToDark')
                }
              >
                {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
              </button>
              <button
                className="icon-btn"
                onClick={() => openModal('settingsOverlay')}
                title={t('app.titlebar.appSettings')}
              >
                <Settings size={15} />
              </button>
              <button
                className="icon-btn"
                onClick={handleHideWindow}
                title={t('app.titlebar.hideOverlay', { hotkey })}
              >
                <EyeOff size={15} />
              </button>
              <button
                className="icon-btn"
                onClick={handleMinimizeWindow}
                title={t('app.titlebar.minimize')}
              >
                <Minus size={15} />
              </button>
              <button
                className="icon-btn"
                onClick={handleToggleMaximize}
                title={isMaximized ? t('app.titlebar.restore') : t('app.titlebar.maximize')}
              >
                {isMaximized ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
              </button>
              <button
                className="icon-btn danger"
                onClick={handleCloseWindow}
                title={t('app.titlebar.minimizeToTray')}
              >
                <X size={15} />
              </button>
            </div>
          </header>

          {/* Atelier Graphite Workspace */}
          <div className="workspace">
        <aside className="sidebar">
          <button
            type="button"
            className="char-block char-block-btn"
            onClick={() => openModal('characterSheet')}
            title={t('characterSheet.title')}
          >
            <span className="char-name">{build.name}</span>
            <span className="char-meta">
              Lv {build.level} • {build.ascendancy !== 'None' ? build.ascendancy : build.className}
              {build.passiveNodeCount
                ? ` • ${t('app.sidebar.passives', { count: build.passiveNodeCount })}`
                : ''}
            </span>
            {build.mainSkill && (
              <span className="char-meta">
                {t('app.sidebar.skill', {
                  name: build.mainSkill.mainSkill,
                  count: build.mainSkill.supportCount,
                })}
              </span>
            )}
          </button>

          <div>
            <div className="section-label">{t('app.sidebar.equipment')}</div>
            <EquipmentPaperdoll
              equipment={build.equipment}
              testOverrides={testOverrides}
              selectedSlot={selectedSlot}
              onSelectSlot={setSelectedSlot}
              onRemoveSlot={unequipSlot}
              variant="sidebar"
            />
          </div>

          <div className="sidebar-footer">
            <div className="pob-inline">
              <input
                type="text"
                placeholder={t('app.sidebar.pobPlaceholder')}
                value={pobInput}
                onChange={(e) => setPobInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleImportPob()}
              />
              <button
                className="btn"
                onClick={handleImportPob}
                title={t('app.sidebar.importPobTitle')}
              >
                <Upload size={13} />
              </button>
            </div>
            <button className="btn" onClick={() => openModal('settingsAccount')}>
              {t('app.sidebar.accountAndBuilds')}
            </button>
            <button
              className="btn btn-ghost"
              onClick={() => {
                loadImportedBuild(createSampleBuild());
                notify(t('app.messages.sampleLoaded'));
              }}
            >
              {t('app.sidebar.loadSample')}
            </button>
          </div>
        </aside>

        <main className="main-panel">
          {(statusMsg || errorMsg) && (
            <div className={`banner ${errorMsg ? 'error' : ''}`}>
              <span>{errorMsg || statusMsg}</span>
              <button
                className="banner-close"
                onClick={clearMessages}
              >
                <X size={14} />
              </button>
            </div>
          )}

          {/* 4 KPI Strip */}
          <section className="kpi-row">
            <div className="kpi-card">
              <span className="kpi-label">{t('app.kpi.maxLife')}</span>
              <div className="kpi-value">
                {previewStats.life} {renderDeltaInline('life')}
              </div>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">{t('app.kpi.estimatedEhp')}</span>
              <div className="kpi-value">
                {previewStats.ehp} {renderDeltaInline('ehp')}
              </div>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">{t('app.kpi.weaponDps')}</span>
              <div className="kpi-value">
                {previewStats.weaponDps} {renderDeltaInline('weaponDps')}
              </div>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">{t('app.kpi.resistances')}</span>
              <div className="kpi-value res">
                {previewStats.fireRes}% / {previewStats.coldRes}% / {previewStats.lightningRes}% /{' '}
                {previewStats.chaosRes}%
              </div>
            </div>
          </section>

          {/* Action Bar */}
          <section className="action-bar">
            <div className="btn-row">
              <button className="btn btn-primary" onClick={handleReadClipboard}>
                <ClipboardPaste size={14} /> {t('app.actions.readClipboard')}
              </button>
              <button className="btn" onClick={() => openModal('catalog')}>
                <BookOpen size={14} /> {t('app.actions.catalog')}
              </button>
              <button className="btn" onClick={() => openModal('currency')}>
                <Coins size={14} /> {t('app.actions.currency')}
              </button>
              <button className="btn" onClick={() => openModal('saveSet')}>
                <Save size={14} /> {t('app.actions.saveSet')}
              </button>
              <button className="btn" onClick={() => openModal('savedSets')}>
                <Bookmark size={14} /> {t('app.actions.savedSets')}
              </button>
              <button className="btn" onClick={() => openModal('skillTree')}>
                <GitFork size={14} /> {t('app.actions.skillTree')}
              </button>
              <button className="btn" onClick={() => openModal('characterSheet')}>
                <User size={14} /> {t('app.actions.characterSheet')}
              </button>
              <button className="btn" onClick={() => openModal('paste')}>
                {t('app.actions.pasteText')}
              </button>
            </div>
            <span className="sim-count">
              {modifiedSlotCount === 0
                ? t('app.actions.noTempChanges')
                : modifiedSlotCount === 1
                  ? t('app.actions.oneSlotModified')
                  : t('app.actions.manySlotsModified', { count: modifiedSlotCount })}
              {modifiedSlotCount > 0 && (
                <button
                  className="btn btn-sm btn-primary"
                  style={{ marginLeft: 10 }}
                  onClick={handleApplyAllToBase}
                >
                  <Check size={12} /> {t('app.actions.saveAllToBase')}
                </button>
              )}
            </span>
          </section>

          {/* Comparison Grid */}
          <section className="compare-grid">
            <div className="panel">
              <div className="panel-head">
                <span>{t('app.compare.originalEquipped')}</span>
                <span className="mono">{selectedSlot}</span>
              </div>
              {equippedItem ? (
                <ItemDetails item={equippedItem} />
              ) : (
                <div className="empty-state">{t('app.compare.noOriginalItem')}</div>
              )}
            </div>

            <div className="panel sim">
              <div className="panel-head">
                <span className="accent-text">
                  {t('app.compare.tempSimulation')}
                  {isSlotModified ? t('app.compare.editedBadge') : ''}
                </span>
                {isSlotModified && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <button
                      className="btn btn-primary btn-sm"
                      onClick={() => handleApplySlotToBase(selectedSlot)}
                      title={t('app.compare.equipToBaseTitle')}
                    >
                      <Check size={12} /> {t('app.compare.equipToBase')}
                    </button>
                    <button
                      className="btn btn-ghost btn-sm"
                      onClick={() => handleResetSlot(selectedSlot)}
                      title={t('app.compare.resetItemTitle')}
                    >
                      <RotateCcw size={12} /> {t('app.compare.resetItem')}
                    </button>
                  </div>
                )}
              </div>

              {activeTestItem ? (
                <>
                  <ItemDetails
                    item={activeTestItem}
                    editable
                    onRemoveMod={handleRemoveModFromCandidate}
                  />
                  <ModAdder onAddMod={(modText) => addModToCandidate(modText)} />
                </>
              ) : (
                <div className="empty-state">{t('app.compare.emptySimulation')}</div>
              )}
            </div>
          </section>

          {/* Deltas Footer */}
          {deltas.length > 0 && (
            <section className="deltas-strip">
              <div className="panel-head">
                <span>{t('app.compare.totalImpact')}</span>
                <span>{t('app.compare.vsOriginal')}</span>
              </div>
              <div className="deltas-grid">
                {deltas.map((d) => {
                  const pos = d.diff > 0;
                  return (
                    <div key={d.key} className={`delta-chip ${pos ? 'pos' : 'neg'}`}>
                      <span>{t(`stats.${d.key}`, { defaultValue: d.label })}</span>
                      <span>
                        {pos ? `+${d.diff}` : d.diff}
                        {d.unit ?? ''}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </main>
      </div>
        </>
      )}

      {/* Manual Paste Modal */}
      {activeModal === 'paste' && (
        <div className="modal-backdrop" onClick={closeModal}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span>{t('app.modals.pasteTitle')}</span>
              <button className="icon-btn" onClick={closeModal}>
                <X size={15} />
              </button>
            </div>
            <textarea
              rows={11}
              placeholder={t('app.modals.pastePlaceholder')}
              value={manualItemText}
              onChange={(e) => setManualItemText(e.target.value)}
            />
            <div className="modal-actions">
              <button className="btn btn-ghost" onClick={closeModal}>
                {t('common.cancel')}
              </button>
              <button className="btn btn-primary" onClick={handleParseManualItem}>
                {t('app.modals.analyzeItem')}
              </button>
            </div>
          </div>
        </div>
      )}

      <Suspense fallback={null}>
        {activeModal === 'catalog' && (
          <CatalogModal
            onClose={closeModal}
            onSelect={(entry: CatalogItemEntry) => {
              const parsed = parsePoe2Item(entry.rawText, entry.slot);
              if (parsed) {
                setTestOverride(entry.slot, parsed);
                notify(t('app.messages.itemLoadedSim', { name: entry.name, slot: entry.slot }));
              }
              closeModal();
            }}
          />
        )}

        {activeModal === 'currency' && <CurrencyExchangeModal onClose={closeModal} />}
      </Suspense>

      {activeModal === 'saveSet' && (
        <div className="modal-backdrop" onClick={closeModal}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span>{t('app.modals.saveSetTitle')}</span>
              <button className="icon-btn" onClick={closeModal}>
                <X size={15} />
              </button>
            </div>
            <p className="modal-desc">
              {t('app.modals.saveSetDescPrefix')}{' '}
              <strong>
                {Object.keys(buildEffectiveEquipmentSnapshot(build.equipment, testOverrides)).length}
              </strong>{' '}
              {t('app.modals.saveSetDescSuffix', { buildName: build.name })}
            </p>
            <input
              type="text"
              placeholder={t('app.modals.saveSetPlaceholder')}
              value={saveSetName}
              onChange={(e) => setSaveSetName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleConfirmSaveSet()}
              autoFocus
            />
            <div className="modal-actions">
              <button className="btn btn-ghost" onClick={closeModal}>
                {t('common.cancel')}
              </button>
              <button className="btn btn-primary" onClick={handleConfirmSaveSet}>
                {t('app.actions.saveSet')}
              </button>
            </div>
          </div>
        </div>
      )}

      <Suspense fallback={null}>
        {activeModal === 'savedSets' && (
          <SavedSetsModal
            onClose={closeModal}
            onLoadToCompare={handleLoadSavedSetToCompare}
            onApplyAsBase={handleApplySavedSetAsBase}
          />
        )}

        {activeModal === 'skillTree' && <SkillTreeModal onClose={closeModal} />}

        {activeModal === 'characterSheet' && (
          <CharacterSheetModal
            lastZone={lastZone}
            onOpenSkillTree={() => openModal('skillTree')}
            onClose={closeModal}
          />
        )}

        {(activeModal === 'settingsAccount' || activeModal === 'settingsOverlay') && (
          <SettingsModal
            initialTab={activeModal === 'settingsAccount' ? 'account' : 'overlay'}
            onUserChanged={(user) => setGggUsername(user)}
            onClose={closeModal}
            onBuildLoaded={(loaded, msg) => {
              loadImportedBuild(loaded);
              setGggUsername(getStoredGggUsername());
              notify(msg);
            }}
          />
        )}
      </Suspense>
      {pendingSlotChoice && (
        <div className="modal-backdrop" onClick={() => setPendingSlotChoice(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span>{t('app.modals.chooseSlotTitle')}</span>
              <button className="icon-btn" onClick={() => setPendingSlotChoice(null)}>
                <X size={15} />
              </button>
            </div>
            <p className="modal-desc">
              {t('app.modals.chooseSlotDesc', { itemName: pendingSlotChoice.item.name })}
            </p>
            <div className="catalog-list">
              {pendingSlotChoice.slots.map((slot) => {
                const current = build.equipment[slot];
                const slotLabel =
                  slot === 'Weapon 1'
                    ? t('app.modals.slotOptions.weapon1')
                    : slot === 'Weapon 2'
                      ? t('app.modals.slotOptions.weapon2')
                      : slot === 'Ring 1'
                        ? t('app.modals.slotOptions.ring1')
                        : t('app.modals.slotOptions.ring2');
                return (
                  <button
                    key={slot}
                    className="catalog-row"
                    onClick={() => {
                      const chosen = pendingSlotChoice.item;
                      setTestOverride(slot, chosen);
                      notify(
                        t('app.messages.itemAddedToCompare', { name: chosen.name, slot })
                      );
                      setPendingSlotChoice(null);
                    }}
                  >
                    <span className="catalog-name">{slotLabel}</span>
                    <span className="catalog-sub" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      {current && <ItemIcon item={current} size={20} />}
                      <span>
                        {current
                          ? t('app.modals.slotCurrent', { name: current.name })
                          : t('app.modals.slotEmpty')}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="modal-actions">
              <button className="btn btn-ghost" onClick={() => setPendingSlotChoice(null)}>
                {t('common.cancel')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
