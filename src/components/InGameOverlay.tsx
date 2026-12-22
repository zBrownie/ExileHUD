import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { invoke } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { getActiveLocale } from '../i18n';
import {
  Bookmark,
  BookOpen,
  Check,
  ClipboardPaste,
  Coins,
  GitFork,
  Globe,
  LayoutGrid,
  Monitor,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Settings,
  Shield,
  Swords,
  User,
  X,
} from 'lucide-react';
import {
  EquipSlot,
  EQUIP_SLOTS,
  POE2_CLASS_ASCENDANCIES,
} from '../types/poe';
import { useBuildStats, useBuildStore } from '../stores/useBuildStore';
import { useAppStore } from '../stores/useAppStore';
import { CharacterStatsContent } from './CharacterStatsContent';
import { EquipmentPaperdoll } from './EquipmentPaperdoll';
import { ItemDetails } from './ItemDetails';
import { ModAdder } from './ModAdder';

interface InGameOverlayProps {
  hasPendingSlotChoice: boolean;
  onReadClipboard: () => void;
  onOpenBuildsBrowser: () => void;
  onReturnToDesktop: () => void;
  onHideOverlay: () => void;
}

type PanelId = 'build' | 'compare' | 'stats';
type ResizeDirection = 'n' | 's' | 'e' | 'w' | 'nw' | 'ne' | 'sw' | 'se';

interface PanelPos {
  x: number;
  y: number;
}

interface PanelSize {
  width: number;
  height: number | null;
}

type PanelPositions = Record<PanelId, PanelPos>;
type PanelSizes = Record<PanelId, PanelSize>;

const POSITIONS_STORAGE_KEY = 'exilehud_overlay_panel_positions';
const SIZES_STORAGE_KEY = 'exilehud_overlay_panel_sizes';
const BUILD_PANEL_WIDTH = 332;
const COMPARE_PANEL_WIDTH = 396;
const STATS_PANEL_WIDTH = 440;
const STATS_PANEL_HEIGHT = 540;
const PANEL_MIN_SIZES: Record<PanelId, { width: number; height: number }> = {
  build: { width: 280, height: 260 },
  compare: { width: 300, height: 240 },
  stats: { width: 320, height: 300 },
};

const RESIZE_DIRECTIONS: ResizeDirection[] = ['n', 's', 'e', 'w', 'nw', 'ne', 'sw', 'se'];

function getDefaultPositions(workspaceWidth = window.innerWidth - 52): PanelPositions {
  const safeWidth = Math.max(820, workspaceWidth);
  return {
    build: { x: 24, y: 20 },
    compare: { x: Math.max(380, safeWidth - COMPARE_PANEL_WIDTH - 24), y: 20 },
    stats: { x: Math.max(60, Math.round((safeWidth - STATS_PANEL_WIDTH) / 2)), y: 24 },
  };
}

function getDefaultSizes(): PanelSizes {
  return {
    build: { width: BUILD_PANEL_WIDTH, height: null },
    compare: { width: COMPARE_PANEL_WIDTH, height: null },
    stats: { width: STATS_PANEL_WIDTH, height: STATS_PANEL_HEIGHT },
  };
}

function loadSavedPositions(): PanelPositions {
  try {
    const raw = localStorage.getItem(POSITIONS_STORAGE_KEY);
    if (!raw) return getDefaultPositions();
    const parsed = JSON.parse(raw) as Partial<PanelPositions>;
    const defaults = getDefaultPositions();
    return {
      build:
        parsed.build && Number.isFinite(parsed.build.x) && Number.isFinite(parsed.build.y)
          ? parsed.build
          : defaults.build,
      compare:
        parsed.compare && Number.isFinite(parsed.compare.x) && Number.isFinite(parsed.compare.y)
          ? parsed.compare
          : defaults.compare,
      stats:
        parsed.stats && Number.isFinite(parsed.stats.x) && Number.isFinite(parsed.stats.y)
          ? parsed.stats
          : defaults.stats,
    };
  } catch {
    return getDefaultPositions();
  }
}

function sanitizePanelSize(raw: Partial<PanelSize> | undefined, fallback: PanelSize, min: { width: number; height: number }): PanelSize {
  if (!raw) return fallback;
  const width = Number.isFinite(raw.width) ? Math.max(min.width, Math.round(raw.width!)) : fallback.width;
  const height =
    raw.height === null
      ? null
      : Number.isFinite(raw.height)
        ? Math.max(min.height, Math.round(raw.height!))
        : fallback.height;
  return { width, height };
}

function loadSavedSizes(): PanelSizes {
  const defaults = getDefaultSizes();
  try {
    const raw = localStorage.getItem(SIZES_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PanelSizes>;
    return {
      build: sanitizePanelSize(parsed.build, defaults.build, PANEL_MIN_SIZES.build),
      compare: sanitizePanelSize(parsed.compare, defaults.compare, PANEL_MIN_SIZES.compare),
      stats: sanitizePanelSize(parsed.stats, defaults.stats, PANEL_MIN_SIZES.stats),
    };
  } catch {
    return defaults;
  }
}

function formatClock(now: Date, locale: string): string {
  return now.toLocaleTimeString(locale, {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDate(now: Date, locale: string): string {
  return now.toLocaleDateString(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function InGameOverlay({
  hasPendingSlotChoice,
  onReadClipboard,
  onOpenBuildsBrowser,
  onReturnToDesktop,
  onHideOverlay,
}: InGameOverlayProps) {
  const { t } = useTranslation();
  const locale = getActiveLocale();
  const hotkey = useAppStore((s) => s.hotkey);
  const captureHotkey = useAppStore((s) => s.captureHotkey);
  const lastZone = useAppStore((s) => s.lastZone);
  const clientLogActive = useAppStore((s) => s.clientLogActive);
  const statusMsg = useAppStore((s) => s.statusMsg);
  const errorMsg = useAppStore((s) => s.errorMsg);
  const activeModal = useAppStore((s) => s.activeModal);
  const openModal = useAppStore((s) => s.openModal);
  const notify = useAppStore((s) => s.notify);
  const hasOpenModal = activeModal !== null || hasPendingSlotChoice;

  const build = useBuildStore((s) => s.build);
  const selectedSlot = useBuildStore((s) => s.selectedSlot);
  const testOverrides = useBuildStore((s) => s.testOverrides);
  const onSelectSlot = useBuildStore((s) => s.setSelectedSlot);
  const onUpdateCharacterInfo = useBuildStore((s) => s.updateCharacterInfo);
  const resetTestSlot = useBuildStore((s) => s.resetTestSlot);
  const unequipSlot = useBuildStore((s) => s.unequipSlot);
  const applyTestSlotToBase = useBuildStore((s) => s.applyTestSlotToBase);
  const applyAllTestOverridesToBase = useBuildStore((s) => s.applyAllTestOverridesToBase);
  const addModToCandidate = useBuildStore((s) => s.addModToCandidate);
  const removeModFromCandidate = useBuildStore((s) => s.removeModFromCandidate);
  const { previewStats, deltas } = useBuildStats();

  function onResetSlot(slot: EquipSlot) {
    resetTestSlot(slot);
    notify(t('app.messages.slotRestored', { slot }));
  }

  function onApplySlotToBase(slot: EquipSlot) {
    applyTestSlotToBase(slot);
    notify(t('app.messages.slotAppliedToBase', { slot }));
  }

  function onApplyAllToBase() {
    const count = applyAllTestOverridesToBase();
    if (count > 0) {
      notify(t('app.messages.allAppliedToBase', { count }));
    }
  }

  function onAddMod(modText: string) {
    addModToCandidate(selectedSlot, modText);
  }

  function onRemoveMod(index: number) {
    removeModFromCandidate(selectedSlot, index);
  }
  const [now, setNow] = useState(() => new Date());
  const [showBuildPanel, setShowBuildPanel] = useState(true);
  const [showComparePanel, setShowComparePanel] = useState(true);
  const [showStatsPanel, setShowStatsPanel] = useState(false);
  const [positions, setPositions] = useState<PanelPositions>(() => loadSavedPositions());
  const [sizes, setSizes] = useState<PanelSizes>(() => loadSavedSizes());
  const [frontPanel, setFrontPanel] = useState<PanelId>('compare');
  const [draggingPanel, setDraggingPanel] = useState<PanelId | null>(null);
  const [resizingPanel, setResizingPanel] = useState<PanelId | null>(null);
  const [editingChar, setEditingChar] = useState(false);
  const [draftName, setDraftName] = useState(build.name);
  const [draftClass, setDraftClass] = useState(build.className);
  const [draftAscendancy, setDraftAscendancy] = useState(build.ascendancy);
  const [draftLevel, setDraftLevel] = useState(String(build.level));

  const workspaceRef = useRef<HTMLElement | null>(null);
  const ignoreCursorRef = useRef<boolean | null>(null);
  const dragStateRef = useRef<{
    panel: PanelId;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    panelWidth: number;
    panelHeight: number;
  } | null>(null);
  const resizeStateRef = useRef<{
    panel: PanelId;
    direction: ResizeDirection;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    originWidth: number;
    originHeight: number;
    preserveAutoHeight: boolean;
  } | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(POSITIONS_STORAGE_KEY, JSON.stringify(positions));
    } catch {
      // Ignore storage errors
    }
  }, [positions]);

  useEffect(() => {
    try {
      localStorage.setItem(SIZES_STORAGE_KEY, JSON.stringify(sizes));
    } catch {
      // Ignore storage errors
    }
  }, [sizes]);

  useEffect(() => {
    let active = true;

    const applyIgnore = (ignore: boolean) => {
      if (ignoreCursorRef.current === ignore) return;
      ignoreCursorRef.current = ignore;
      getCurrentWindow().setIgnoreCursorEvents(ignore).catch(() => {});
    };

    if (hasOpenModal || draggingPanel !== null || resizingPanel !== null) {
      applyIgnore(false);
      return;
    }

    let lastX = Number.NaN;
    let lastY = Number.NaN;
    let inFlight = false;

    const timer = setInterval(async () => {
      if (!active || inFlight || document.hidden) return;
      inFlight = true;
      try {
        const pos = await invoke<[number, number] | null>('get_cursor_logical_pos');
        if (!active || !pos) return;
        const [x, y] = pos;
        if (x === lastX && y === lastY) return;
        lastX = x;
        lastY = y;

        const el = document.elementFromPoint(x, y);
        const overInteractive = Boolean(
          el?.closest('.steam-topbar, .steam-panel, .steam-dock-wrap, .modal-backdrop')
        );
        applyIgnore(!overInteractive);
      } catch {
        // Ignore outside Tauri
      } finally {
        inFlight = false;
      }
    }, 55);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [hasOpenModal, draggingPanel, resizingPanel]);

  useEffect(() => {
    return () => {
      getCurrentWindow().setIgnoreCursorEvents(false).catch(() => {});
    };
  }, []);

  function clampPosition(x: number, y: number, panelWidth: number, panelHeight: number): PanelPos {
    const ws = workspaceRef.current;
    const maxW = ws ? ws.clientWidth : window.innerWidth - 52;
    const maxH = ws ? ws.clientHeight : window.innerHeight - 160;
    const maxX = Math.max(0, maxW - panelWidth);
    const maxY = Math.max(0, maxH - Math.min(panelHeight, maxH));
    return {
      x: Math.round(Math.min(Math.max(0, x), maxX)),
      y: Math.round(Math.min(Math.max(0, y), maxY)),
    };
  }

  function handleTitlePointerDown(panel: PanelId, e: React.PointerEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest('button')) return;
    const panelEl = e.currentTarget.parentElement;
    const panelWidth = panelEl?.offsetWidth ?? (panel === 'build' ? BUILD_PANEL_WIDTH : COMPARE_PANEL_WIDTH);
    const panelHeight = panelEl?.offsetHeight ?? 360;

    setFrontPanel(panel);
    setDraggingPanel(panel);
    dragStateRef.current = {
      panel,
      startX: e.clientX,
      startY: e.clientY,
      originX: positions[panel].x,
      originY: positions[panel].y,
      panelWidth,
      panelHeight,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function handleTitlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const drag = dragStateRef.current;
    if (!drag) return;
    const nextX = drag.originX + (e.clientX - drag.startX);
    const nextY = drag.originY + (e.clientY - drag.startY);
    const clamped = clampPosition(nextX, nextY, drag.panelWidth, drag.panelHeight);
    setPositions((prev) => ({
      ...prev,
      [drag.panel]: clamped,
    }));
  }

  function handleTitlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragStateRef.current) return;
    dragStateRef.current = null;
    setDraggingPanel(null);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  }

  function handleResizePointerDown(
    panel: PanelId,
    direction: ResizeDirection,
    e: React.PointerEvent<HTMLDivElement>
  ) {
    e.stopPropagation();
    const panelEl = e.currentTarget.parentElement;
    const originWidth = panelEl?.offsetWidth ?? sizes[panel].width;
    const originHeight = panelEl?.offsetHeight ?? sizes[panel].height ?? 360;
    const isHorizontalOnly = direction === 'e' || direction === 'w';

    setFrontPanel(panel);
    setResizingPanel(panel);
    resizeStateRef.current = {
      panel,
      direction,
      startX: e.clientX,
      startY: e.clientY,
      originX: positions[panel].x,
      originY: positions[panel].y,
      originWidth,
      originHeight,
      preserveAutoHeight: isHorizontalOnly && sizes[panel].height === null,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function handleResizePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const resize = resizeStateRef.current;
    if (!resize) return;

    const ws = workspaceRef.current;
    const maxW = ws ? ws.clientWidth : window.innerWidth - 52;
    const maxH = ws ? ws.clientHeight : window.innerHeight - 160;
    const min = PANEL_MIN_SIZES[resize.panel];

    const dx = e.clientX - resize.startX;
    const dy = e.clientY - resize.startY;

    let nextX = resize.originX;
    let nextY = resize.originY;
    let nextWidth = resize.originWidth;
    let nextHeight = resize.originHeight;

    if (resize.direction.includes('e')) {
      const maxPanelW = Math.max(min.width, maxW - resize.originX);
      nextWidth = Math.min(Math.max(min.width, resize.originWidth + dx), maxPanelW);
    } else if (resize.direction.includes('w')) {
      const maxLeft = Math.max(0, resize.originX + resize.originWidth - min.width);
      nextX = Math.min(Math.max(0, resize.originX + dx), maxLeft);
      nextWidth = Math.max(min.width, resize.originX + resize.originWidth - nextX);
    }

    if (resize.direction.includes('s')) {
      const maxPanelH = Math.max(min.height, maxH - resize.originY);
      nextHeight = Math.min(Math.max(min.height, resize.originHeight + dy), maxPanelH);
    } else if (resize.direction.includes('n')) {
      const maxTop = Math.max(0, resize.originY + resize.originHeight - min.height);
      nextY = Math.min(Math.max(0, resize.originY + dy), maxTop);
      nextHeight = Math.max(min.height, resize.originY + resize.originHeight - nextY);
    }

    if (nextX !== resize.originX || nextY !== resize.originY) {
      setPositions((prev) => ({
        ...prev,
        [resize.panel]: { x: Math.round(nextX), y: Math.round(nextY) },
      }));
    }

    setSizes((prev) => ({
      ...prev,
      [resize.panel]: {
        width: Math.round(nextWidth),
        height: resize.preserveAutoHeight ? null : Math.round(nextHeight),
      },
    }));
  }

  function handleResizePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (!resizeStateRef.current) return;
    resizeStateRef.current = null;
    setResizingPanel(null);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  }

  function handleResetLayout() {
    const wsWidth = workspaceRef.current?.clientWidth ?? window.innerWidth - 52;
    setPositions(getDefaultPositions(wsWidth));
    setSizes(getDefaultSizes());
    setShowBuildPanel(true);
    setShowComparePanel(true);
  }

  const equippedItem = build.equipment[selectedSlot] ?? null;
  const activeItem = testOverrides[selectedSlot] ?? equippedItem;
  const isModified = Boolean(testOverrides[selectedSlot]);
  const modifiedCount = Object.keys(testOverrides).length;
  const displayClass =
    build.ascendancy && build.ascendancy !== 'None' ? build.ascendancy : build.className;

  const classOptions = Object.keys(POE2_CLASS_ASCENDANCIES).includes(draftClass)
    ? Object.keys(POE2_CLASS_ASCENDANCIES)
    : [draftClass, ...Object.keys(POE2_CLASS_ASCENDANCIES)];
  const ascendancyOptions = POE2_CLASS_ASCENDANCIES[draftClass] ?? ['None'];

  function handleOpenCharEditor() {
    setDraftName(build.name);
    setDraftClass(build.className || 'Mercenary');
    setDraftAscendancy(build.ascendancy || 'None');
    setDraftLevel(String(build.level || 1));
    setEditingChar(true);
  }

  function handleClassChange(nextClass: string) {
    setDraftClass(nextClass);
    const allowed = POE2_CLASS_ASCENDANCIES[nextClass] ?? ['None'];
    if (!allowed.includes(draftAscendancy)) {
      setDraftAscendancy('None');
    }
  }

  function handleSaveChar() {
    onUpdateCharacterInfo({
      name: draftName,
      className: draftClass,
      ascendancy: draftAscendancy,
      level: Number(draftLevel) || build.level,
    });
    setEditingChar(false);
  }

  return (
    <div className="steam-overlay-root">
      {/* Top Bar */}
      <header className="steam-topbar">
        <div className="steam-clock-block">
          <div className="steam-clock-time mono">{formatClock(now, locale)}</div>
          <div className="steam-clock-meta">
            <div>{formatDate(now, locale)}</div>
            <div>
              {lastZone
                ? t('overlay.zoneLabel', { zone: lastZone })
                : clientLogActive
                  ? t('overlay.clientLogActive')
                  : t('overlay.inGameOverlay')}
              {' • '}
              {build.name} (Lv {build.level} • {displayClass})
            </div>
          </div>
          <button className="steam-btn-sm" onClick={onReturnToDesktop}>
            {t('overlay.openMainWindow')}
          </button>
        </div>

        <div className="steam-return-block">
          <div className="steam-return-text">
            <div className="steam-return-title">{t('overlay.returnToGame')}</div>
            <div className="steam-return-hint">({hotkey})</div>
          </div>
          <button
            className="steam-close-x"
            onClick={onHideOverlay}
            title={t('overlay.hideOverlayTitle', { hotkey })}
          >
            <X size={20} />
          </button>
        </div>
      </header>

      {/* Free-drag Floating Panels Workspace */}
      <main className="steam-workspace" ref={workspaceRef}>
        {showBuildPanel && (
          <section
            className={`steam-panel steam-panel-left ${sizes.build.height !== null ? 'has-custom-height' : ''} ${resizingPanel === 'build' ? 'resizing' : ''}`}
            style={{
              left: positions.build.x,
              top: positions.build.y,
              width: sizes.build.width,
              height: sizes.build.height ?? undefined,
              zIndex: frontPanel === 'build' ? 20 : 10,
            }}
            onPointerDown={() => setFrontPanel('build')}
          >
            <div
              className={`steam-panel-titlebar ${draggingPanel === 'build' ? 'dragging' : ''}`}
              onPointerDown={(e) => handleTitlePointerDown('build', e)}
              onPointerMove={handleTitlePointerMove}
              onPointerUp={handleTitlePointerUp}
              onPointerCancel={handleTitlePointerUp}
            >
              <h2>{t('overlay.buildOverview')}</h2>
              <button
                className="steam-panel-close"
                onClick={() => setShowBuildPanel(false)}
                title={t('overlay.closePanel')}
              >
                <X size={15} />
              </button>
            </div>

            <div className="steam-panel-content">
              <div className="steam-section-bar">
              <span>{t('overlay.characterSection')}</span>
              {!editingChar && (
                <button
                  className="steam-mini-action"
                  onClick={handleOpenCharEditor}
                  title={t('overlay.editCharacterTitle')}
                >
                  <Pencil size={10} />
                </button>
              )}
            </div>
            <div className="steam-panel-body">
              {editingChar ? (
                <div className="steam-char-form">
                  <div className="steam-char-form-row">
                    <label className="steam-char-field grow">
                      <span>{t('overlay.charNameLabel')}</span>
                      <input
                        type="text"
                        value={draftName}
                        onChange={(e) => setDraftName(e.target.value)}
                      />
                    </label>
                    <label className="steam-char-field level">
                      <span>{t('overlay.charLevelLabel')}</span>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={draftLevel}
                        onChange={(e) => setDraftLevel(e.target.value)}
                      />
                    </label>
                  </div>
                  <div className="steam-char-form-row">
                    <label className="steam-char-field grow">
                      <span>{t('overlay.charClassLabel')}</span>
                      <select
                        value={draftClass}
                        onChange={(e) => handleClassChange(e.target.value)}
                      >
                        {classOptions.map((cls) => (
                          <option key={cls} value={cls}>
                            {cls}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="steam-char-field grow">
                      <span>{t('overlay.charAscendancyLabel')}</span>
                      <select
                        value={draftAscendancy}
                        onChange={(e) => setDraftAscendancy(e.target.value)}
                      >
                        {ascendancyOptions.map((asc) => (
                          <option key={asc} value={asc}>
                            {asc === 'None' ? t('overlay.charAscendancyNone') : asc}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div className="steam-char-form-actions">
                    <button
                      className="steam-mini-action reset"
                      onClick={() => setEditingChar(false)}
                    >
                      {t('common.cancel')}
                    </button>
                    <button className="steam-mini-action" onClick={handleSaveChar}>
                      {t('overlay.saveCharacter')}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="steam-char-summary">
                  <span className="steam-char-name">{build.name}</span>
                  <span className="mono steam-char-meta">
                    Lv {build.level} • {build.className}
                    {build.ascendancy && build.ascendancy !== 'None'
                      ? ` (${build.ascendancy})`
                      : ''}
                  </span>
                </div>
              )}
            </div>

            <div className="steam-section-bar">
              <span>{t('overlay.mainStats')}</span>
              <span className="mono">{build.source}</span>
            </div>
            <div className="steam-panel-body">
              <div className="steam-stat-row">
                <span>{t('overlay.maxLife')}</span>
                <span className="mono">{previewStats.life}</span>
              </div>
              <div className="steam-stat-row">
                <span>{t('overlay.estimatedEhp')}</span>
                <span className="mono">{previewStats.ehp}</span>
              </div>
              <div className="steam-stat-row">
                <span>{t('overlay.mainWeaponDps')}</span>
                <span className="mono accent-gold">{previewStats.weaponDps}</span>
              </div>
              <div className="steam-stat-row">
                <span>{t('overlay.resistances')}</span>
                <span className="mono">
                  {previewStats.fireRes}/{previewStats.coldRes}/{previewStats.lightningRes}/
                  {previewStats.chaosRes}%
                </span>
              </div>
            </div>

            <div className="steam-section-bar">
              <span>{t('overlay.equippedSlots')}</span>
              <div className="steam-inline-actions">
                <span>
                  {modifiedCount > 0
                    ? t('overlay.simCountShort', { count: modifiedCount })
                    : `${EQUIP_SLOTS.length}`}
                </span>
                {modifiedCount > 0 && (
                  <button
                    className="steam-mini-action"
                    onClick={onApplyAllToBase}
                    title={t('overlay.saveBaseAllTitle')}
                  >
                    <Check size={11} style={{ marginRight: 3 }} />
                    {t('overlay.saveBase')}
                  </button>
                )}
              </div>
            </div>
            <div className="steam-panel-body">
              <EquipmentPaperdoll
                equipment={build.equipment}
                testOverrides={testOverrides}
                selectedSlot={selectedSlot}
                onSelectSlot={onSelectSlot}
                onRemoveSlot={unequipSlot}
                variant="overlay"
              />
            </div>
            </div>

            {RESIZE_DIRECTIONS.map((dir) => (
              <div
                key={dir}
                className={`steam-resize-handle steam-resize-${dir}`}
                onPointerDown={(e) => handleResizePointerDown('build', dir, e)}
                onPointerMove={handleResizePointerMove}
                onPointerUp={handleResizePointerUp}
                onPointerCancel={handleResizePointerUp}
              />
            ))}
          </section>
        )}

        {showComparePanel && (
          <section
            className={`steam-panel steam-panel-right ${sizes.compare.height !== null ? 'has-custom-height' : ''} ${resizingPanel === 'compare' ? 'resizing' : ''}`}
            style={{
              left: positions.compare.x,
              top: positions.compare.y,
              width: sizes.compare.width,
              height: sizes.compare.height ?? undefined,
              zIndex: frontPanel === 'compare' ? 20 : 10,
            }}
            onPointerDown={() => setFrontPanel('compare')}
          >
            <div
              className={`steam-panel-titlebar ${draggingPanel === 'compare' ? 'dragging' : ''}`}
              onPointerDown={(e) => handleTitlePointerDown('compare', e)}
              onPointerMove={handleTitlePointerMove}
              onPointerUp={handleTitlePointerUp}
              onPointerCancel={handleTitlePointerUp}
            >
              <h2>{t('overlay.comparatorTitle', { slot: selectedSlot })}</h2>
              <button
                className="steam-panel-close"
                onClick={() => setShowComparePanel(false)}
                title={t('overlay.closePanel')}
              >
                <X size={15} />
              </button>
            </div>

            <div className="steam-section-bar">
              <span>{isModified ? t('overlay.simCandidate') : t('overlay.equippedItem')}</span>
              <div className="steam-inline-actions">
                <button className="steam-mini-action" onClick={onReadClipboard}>
                  {t('overlay.readCtrlC')}
                </button>
                {isModified && (
                  <>
                    <button
                      className="steam-mini-action"
                      onClick={() => onApplySlotToBase(selectedSlot)}
                      title={t('overlay.equipToBaseTitle')}
                    >
                      <Check size={11} style={{ marginRight: 3 }} />
                      {t('overlay.equipToBase')}
                    </button>
                    <button
                      className="steam-mini-action reset"
                      onClick={() => onResetSlot(selectedSlot)}
                      title={t('overlay.restoreOriginalTitle')}
                    >
                      <RotateCcw size={11} />
                    </button>
                  </>
                )}
              </div>
            </div>
            <div className="steam-panel-body steam-scroll-body">
              {activeItem ? (
                <>
                  <ItemDetails
                    item={activeItem}
                    editable
                    onRemoveMod={onRemoveMod}
                  />
                  <ModAdder onAddMod={onAddMod} />
                </>
              ) : (
                <div className="empty-state">{t('overlay.emptySlotHint')}</div>
              )}
            </div>

            <div className="steam-section-bar">
              <span>{t('overlay.buildImpactTitle')}</span>
              <span>
                {deltas.length > 0
                  ? t('overlay.changesShort', { count: deltas.length })
                  : t('overlay.noChanges')}
              </span>
            </div>
            <div className="steam-panel-body">
              {deltas.length === 0 ? (
                <div className="empty-state">{t('overlay.deltasEmptyHint')}</div>
              ) : (
                <div className="steam-delta-grid">
                  {deltas.slice(0, 6).map((d) => (
                    <div key={d.key} className="steam-delta-box">
                      <span>{t(`stats.${d.key}`, { defaultValue: d.label })}</span>
                      <span className={`mono ${d.diff >= 0 ? 'pos' : 'neg'}`}>
                        {d.diff >= 0 ? `+${d.diff}` : d.diff}
                        {d.unit ?? ''}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {RESIZE_DIRECTIONS.map((dir) => (
              <div
                key={dir}
                className={`steam-resize-handle steam-resize-${dir}`}
                onPointerDown={(e) => handleResizePointerDown('compare', dir, e)}
                onPointerMove={handleResizePointerMove}
                onPointerUp={handleResizePointerUp}
                onPointerCancel={handleResizePointerUp}
              />
            ))}
          </section>
        )}

        {showStatsPanel && (
          <section
            className={`steam-panel steam-panel-stats ${sizes.stats.height !== null ? 'has-custom-height' : ''} ${resizingPanel === 'stats' ? 'resizing' : ''}`}
            style={{
              left: positions.stats.x,
              top: positions.stats.y,
              width: sizes.stats.width,
              height: sizes.stats.height ?? undefined,
              zIndex: frontPanel === 'stats' ? 22 : 12,
            }}
            onPointerDown={() => setFrontPanel('stats')}
          >
            <div
              className={`steam-panel-titlebar ${draggingPanel === 'stats' ? 'dragging' : ''}`}
              onPointerDown={(e) => handleTitlePointerDown('stats', e)}
              onPointerMove={handleTitlePointerMove}
              onPointerUp={handleTitlePointerUp}
              onPointerCancel={handleTitlePointerUp}
            >
              <h2>{t('overlay.characterStatsTitle')}</h2>
              <button
                className="steam-panel-close"
                onClick={() => setShowStatsPanel(false)}
                title={t('overlay.closePanel')}
              >
                <X size={15} />
              </button>
            </div>

            <div className="steam-panel-content steam-stats-panel-content">
              <CharacterStatsContent
                lastZone={lastZone}
                onOpenSkillTree={() => openModal('skillTree')}
                onSelectSlot={(slot) => {
                  onSelectSlot(slot);
                  setShowComparePanel(true);
                }}
                compact
              />
            </div>

            {RESIZE_DIRECTIONS.map((dir) => (
              <div
                key={dir}
                className={`steam-resize-handle steam-resize-${dir}`}
                onPointerDown={(e) => handleResizePointerDown('stats', dir, e)}
                onPointerMove={handleResizePointerMove}
                onPointerUp={handleResizePointerUp}
                onPointerCancel={handleResizePointerUp}
              />
            ))}
          </section>
        )}
      </main>

      {/* Bottom Steam Dock + Toast */}
      <footer className="steam-dock-wrap">
        <div className="steam-dock">
          <button
            className={`steam-dock-btn ${showBuildPanel ? 'active' : ''}`}
            onClick={() => setShowBuildPanel((v) => !v)}
            title={t('overlay.dock.buildOverview')}
          >
            <Shield size={17} />
          </button>
          <button
            className={`steam-dock-btn ${showComparePanel ? 'active' : ''}`}
            onClick={() => setShowComparePanel((v) => !v)}
            title={t('overlay.dock.itemComparator')}
          >
            <Swords size={17} />
          </button>
          <button
            className={`steam-dock-btn ${showStatsPanel ? 'active' : ''}`}
            onClick={() => {
              setShowStatsPanel((v) => !v);
              setFrontPanel('stats');
            }}
            title={t('overlay.dock.characterStats')}
          >
            <User size={17} />
          </button>
          <button
            className="steam-dock-btn"
            onClick={onReadClipboard}
            title={t('overlay.dock.readClipboard')}
          >
            <ClipboardPaste size={17} />
          </button>
          <button
            className="steam-dock-btn"
            onClick={() => openModal('paste')}
            title={t('overlay.dock.pasteManual')}
          >
            <Plus size={17} />
          </button>
          <button
            className="steam-dock-btn"
            onClick={() => openModal('catalog')}
            title={t('overlay.dock.itemCatalog')}
          >
            <BookOpen size={17} />
          </button>
          <button
            className="steam-dock-btn"
            onClick={() => openModal('currency')}
            title={t('overlay.dock.currencyExchange')}
          >
            <Coins size={17} />
          </button>
          <button
            className="steam-dock-btn"
            onClick={() => openModal('saveSet')}
            title={t('overlay.dock.saveCurrentSet')}
          >
            <Save size={17} />
          </button>
          <button
            className="steam-dock-btn"
            onClick={() => openModal('savedSets')}
            title={t('overlay.dock.savedSets')}
          >
            <Bookmark size={17} />
          </button>
          <button
            className="steam-dock-btn"
            onClick={() => openModal('skillTree')}
            title={t('overlay.dock.skillTree')}
          >
            <GitFork size={17} />
          </button>
          <button
            className="steam-dock-btn"
            onClick={onOpenBuildsBrowser}
            title={t('overlay.dock.buildsBrowser')}
          >
            <Globe size={17} />
          </button>
          <button
            className="steam-dock-btn"
            onClick={handleResetLayout}
            title={t('overlay.dock.resetLayout')}
          >
            <LayoutGrid size={17} />
          </button>
          <div className="steam-dock-sep" />
          <button
            className="steam-dock-btn"
            onClick={() => openModal('settingsOverlay')}
            title={t('overlay.dock.settings')}
          >
            <Settings size={17} />
          </button>
          <button
            className="steam-dock-btn"
            onClick={onReturnToDesktop}
            title={t('overlay.dock.returnToDesktop')}
          >
            <Monitor size={17} />
          </button>
        </div>

        <div className={`steam-toast ${errorMsg ? 'error' : ''}`}>
          <strong>
            {errorMsg
              ? t('overlay.toast.warning')
              : statusMsg
                ? 'ExileHUD'
                : t('overlay.toast.activeTitle')}
          </strong>
          <span>
            {errorMsg ||
              statusMsg ||
              t('overlay.toast.defaultHint', { captureHotkey, hotkey })}
          </span>
        </div>
      </footer>
    </div>
  );
}
