import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ChevronRight,
  Compass,
  Minus,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  AttributeChoice,
  SkillTreeData,
  buildAdjacency,
  buildResolvedNodeMap,
  buildSpatialIndex,
  findAscendancyObj,
  findClassIndex,
  findClassStartNodeId,
  findShortestPath,
  formatAttributeChoiceStat,
  formatSkillStat,
  getCachedSkillTreeData,
  getGenericAttributeAmount,
  isGenericAttributeNode,
  loadSkillTreeData,
  pruneDisconnected,
  querySpatialIndex,
  resolveNodeForClass,
  searchTreeNodes,
  summarizeTreeStats,
} from '../lib/skillTree';
import { pruneAttributeChoices, serializePassiveNodes } from '../lib/buildStorage';

import {
  AttrPickerState,
  Camera,
  INITIAL_ZOOM,
  MAX_ZOOM,
  MIN_ZOOM,
  SkillTreeIconsManifest,
  drawSkillTreeCanvas,
  getNodeRadius,
} from './skillTree/skillTreeCanvas';
import { useBuildStore } from '../stores/useBuildStore';
export type { SkillTreeUpdate } from '../stores/useBuildStore';

interface SkillTreeModalProps {
  onClose: () => void;
}

let cachedIconsManifest: SkillTreeIconsManifest | null = null;
let cachedIconSprite: ImageBitmap | null = null;
let inflightIconsPromise: Promise<{ manifest: SkillTreeIconsManifest; bitmap: ImageBitmap } | null> | null = null;

function loadSkillTreeIcons(): Promise<{
  manifest: SkillTreeIconsManifest;
  bitmap: ImageBitmap;
} | null> {
  if (cachedIconsManifest && cachedIconSprite) {
    return Promise.resolve({ manifest: cachedIconsManifest, bitmap: cachedIconSprite });
  }
  if (!inflightIconsPromise) {
    inflightIconsPromise = fetch('/assets/skilltree/icons-map.json')
      .then((res) => (res.ok ? (res.json() as Promise<SkillTreeIconsManifest>) : null))
      .then(async (manifest) => {
        if (!manifest) return null;
        const imgRes = await fetch(manifest.sprite);
        if (!imgRes.ok) return null;
        const blob = await imgRes.blob();
        const bitmap = await createImageBitmap(blob);
        cachedIconsManifest = manifest;
        cachedIconSprite = bitmap;
        return { manifest, bitmap };
      })
      .catch(() => {
        inflightIconsPromise = null;
        return null;
      });
  }
  return inflightIconsPromise;
}

export function SkillTreeModal({ onClose }: SkillTreeModalProps) {
  const { t } = useTranslation();
  const build = useBuildStore((s) => s.build);
  const updateSkillTree = useBuildStore((s) => s.updateSkillTree);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const tooltipCoordsRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const [treeData, setTreeData] = useState<SkillTreeData | null>(() => getCachedSkillTreeData());
  const [loadError, setLoadError] = useState<string | null>(null);
  const [iconsManifest, setIconsManifest] = useState<SkillTreeIconsManifest | null>(
    () => cachedIconsManifest
  );
  const [iconSprite, setIconSprite] = useState<ImageBitmap | null>(() => cachedIconSprite);

  const [className, setClassName] = useState<string>(build.className || 'Witch');
  const [ascendancy, setAscendancy] = useState<string>(build.ascendancy || 'None');
  const [allocated, setAllocated] = useState<Set<string>>(() => {
    const initial = new Set<string>();
    for (const id of build.passiveNodes ?? []) {
      initial.add(String(id));
    }
    return initial;
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [searchCursor, setSearchCursor] = useState(0);
  const [showSummary, setShowSummary] = useState(true);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [attributeChoices, setAttributeChoices] = useState<Record<string, AttributeChoice>>(
    () => ({ ...(build.attributeChoices ?? {}) })
  );
  const [attrPicker, setAttrPicker] = useState<AttrPickerState | null>(null);
  const initialBuildNodesRef = useRef<number[]>(build.passiveNodes ?? []);
  const initialAttributeChoicesRef = useRef<Record<string, AttributeChoice>>(
    build.attributeChoices ?? {}
  );

  const [camera, setCamera] = useState<Camera>(() => {
    const cached = getCachedSkillTreeData();
    if (cached) {
      const startId = findClassStartNodeId(cached, build.className || 'Witch');
      if (startId && cached.nodes[startId]) {
        return {
          x: cached.nodes[startId].x,
          y: cached.nodes[startId].y,
          zoom: INITIAL_ZOOM,
        };
      }
    }
    return { x: 0, y: 0, zoom: INITIAL_ZOOM };
  });
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef<{
    dragging: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    camX: number;
    camY: number;
  }>({ dragging: false, moved: false, startX: 0, startY: 0, camX: 0, camY: 0 });

  // Lazy load compact skill tree JSON (cached in module)
  useEffect(() => {
    if (treeData) return;
    let cancelled = false;
    loadSkillTreeData()
      .then((data) => {
        if (cancelled) return;
        setTreeData(data);
        const startId = findClassStartNodeId(data, className);
        if (startId && data.nodes[startId]) {
          setCamera({ x: data.nodes[startId].x, y: data.nodes[startId].y, zoom: INITIAL_ZOOM });
        }
      })
      .catch((err) => {
        if (!cancelled) setLoadError(String(err));
      });
    return () => {
      cancelled = true;
    };
    // Initial fetch only runs once; class changes re-center via handleClassChange
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Lazy load extracted skill tree icon spritesheet & manifest (cached in module)
  useEffect(() => {
    if (iconsManifest && iconSprite) return;
    let cancelled = false;
    loadSkillTreeIcons().then((loaded) => {
      if (!loaded || cancelled) return;
      setIconsManifest(loaded.manifest);
      setIconSprite(loaded.bitmap);
    });
    return () => {
      cancelled = true;
    };
  }, [iconsManifest, iconSprite]);

  const adjacency = useMemo(() => (treeData ? buildAdjacency(treeData) : new Map()), [treeData]);
  const spatialIndex = useMemo(
    () => (treeData ? buildSpatialIndex(treeData) : null),
    [treeData]
  );
  const resolvedNodes = useMemo(
    () => (treeData ? buildResolvedNodeMap(treeData, className, ascendancy) : undefined),
    [treeData, className, ascendancy]
  );

  const startNodeId = useMemo(
    () => (treeData ? findClassStartNodeId(treeData, className) : null),
    [treeData, className]
  );

  const ascObj = useMemo(
    () => (treeData ? findAscendancyObj(treeData, className, ascendancy) : undefined),
    [treeData, className, ascendancy]
  );

  const availableAscendancies = useMemo(() => {
    if (!treeData) return [];
    const cls = treeData.classes[findClassIndex(treeData, className)];
    return cls?.ascendancies ?? [];
  }, [treeData, className]);

  const searchMatches = useMemo(() => {
    if (!treeData || !searchQuery.trim()) return [];
    return searchTreeNodes(searchQuery, treeData, className, ascendancy);
  }, [treeData, searchQuery, className, ascendancy]);

  const searchMatchSet = useMemo(() => new Set(searchMatches), [searchMatches]);

  const hoverPath = useMemo(() => {
    if (!treeData || !startNodeId || !hoveredId) return [];
    if (allocated.has(hoveredId)) return [];
    return findShortestPath(startNodeId, hoveredId, allocated, adjacency, treeData, ascObj?.id);
  }, [treeData, startNodeId, hoveredId, allocated, adjacency, ascObj]);

  const hoverPathSet = useMemo(() => new Set(hoverPath), [hoverPath]);

  const summary = useMemo(() => {
    if (!treeData) return { pointsUsed: 0, str: 0, dex: 0, int: 0, stats: [] };
    return summarizeTreeStats(allocated, treeData, className, ascendancy, attributeChoices);
  }, [allocated, treeData, className, ascendancy, attributeChoices]);

  const allocatedAttributeNodes = useMemo(() => {
    if (!treeData) return [];
    const list: {
      idStr: string;
      amount: number;
      choice?: AttributeChoice;
    }[] = [];
    for (const idStr of allocated) {
      const node = resolveNodeForClass(idStr, treeData, className, ascendancy);
      if (!node || node.classStartIndex || !isGenericAttributeNode(node)) continue;
      list.push({
        idStr,
        amount: getGenericAttributeAmount(node),
        choice: attributeChoices[idStr],
      });
    }
    return list;
  }, [allocated, treeData, className, ascendancy, attributeChoices]);

  useEffect(() => {
    if (!attrPicker) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAttrPicker(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [attrPicker]);

  const focusNode = useCallback(
    (nodeId: string, zoomLevel = 0.11) => {
      if (!treeData) return;
      const node = treeData.nodes[nodeId];
      if (!node) return;
      setCamera((prev) => ({
        x: node.x,
        y: node.y,
        zoom: Math.max(prev.zoom, zoomLevel),
      }));
    },
    [treeData]
  );

  const commitTreeChange = useCallback(
    (
      nextClass: string,
      nextAscendancy: string,
      nextAllocated: Set<string>,
      nextChoices: Record<string, AttributeChoice>
    ) => {
      if (!treeData) return;
      const nextSummary = summarizeTreeStats(
        nextAllocated,
        treeData,
        nextClass,
        nextAscendancy,
        nextChoices
      );
      updateSkillTree({
        className: nextClass,
        ascendancy: nextAscendancy,
        passiveNodes: serializePassiveNodes(nextAllocated),
        passiveNodeCount: nextSummary.pointsUsed,
        attributeChoices: nextChoices,
      });
    },
    [treeData, updateSkillTree]
  );

  const handleClassChange = (nextClass: string) => {
    setClassName(nextClass);
    setAscendancy('None');
    setAttrPicker(null);
    const nextChoices: Record<string, AttributeChoice> = {};
    setAttributeChoices(nextChoices);
    if (treeData) {
      const nextStart = findClassStartNodeId(treeData, nextClass);
      const nextAllocated = nextStart ? new Set([nextStart]) : new Set<string>();
      setAllocated(nextAllocated);
      if (nextStart) {
        const n = treeData.nodes[nextStart];
        if (n) setCamera((prev) => ({ ...prev, x: n.x, y: n.y }));
      }
      commitTreeChange(nextClass, 'None', nextAllocated, nextChoices);
    }
  };

  const handleAscendancyChange = (nextAscendancy: string) => {
    setAscendancy(nextAscendancy);
    commitTreeChange(className, nextAscendancy, allocated, attributeChoices);
  };

  const handleResetTree = () => {
    setAttrPicker(null);
    const nextChoices: Record<string, AttributeChoice> = {};
    setAttributeChoices(nextChoices);
    const nextAllocated = startNodeId ? new Set([startNodeId]) : new Set<string>();
    setAllocated(nextAllocated);
    commitTreeChange(className, ascendancy, nextAllocated, nextChoices);
  };

  const handleRestoreBuildNodes = () => {
    setAttrPicker(null);
    const next = new Set<string>();
    if (startNodeId) next.add(startNodeId);
    for (const id of initialBuildNodesRef.current) {
      next.add(String(id));
    }
    const pruned = pruneAttributeChoices(next, initialAttributeChoicesRef.current);
    setAllocated(next);
    setAttributeChoices(pruned);
    commitTreeChange(className, ascendancy, next, pruned);
  };

  // Hit test world coordinates using spatial grid index
  const findNodeAtScreen = useCallback(
    (clientX: number, clientY: number): string | null => {
      const canvas = canvasRef.current;
      if (!canvas || !treeData || !spatialIndex) return null;
      const rect = canvas.getBoundingClientRect();
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      const wx = (sx - rect.width / 2) / camera.zoom + camera.x;
      const wy = (sy - rect.height / 2) / camera.zoom + camera.y;

      let bestId: string | null = null;
      let bestDist = Infinity;

      const candidates = querySpatialIndex(spatialIndex, wx, wy);
      for (const idStr of candidates) {
        const node = treeData.nodes[idStr];
        if (!node || node.isMastery) continue;
        const r = getNodeRadius(node) * 1.35;
        const dx = wx - node.x;
        const dy = wy - node.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= r && dist < bestDist) {
          bestDist = dist;
          bestId = idStr;
        }
      }
      return bestId;
    },
    [treeData, spatialIndex, camera]
  );

  // Render canvas coalesced via requestAnimationFrame
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container || !treeData) return;

    const rafId = requestAnimationFrame(() => {
      drawSkillTreeCanvas({
        canvas,
        container,
        treeData,
        resolvedNodes,
        camera,
        allocated,
        startNodeId,
        hoverPathSet,
        hoveredId,
        searchMatchSet,
        ascendancyId: ascObj?.id,
        className,
        ascendancy,
        iconsManifest,
        iconSprite,
        attributeChoices,
      });
    });
    return () => cancelAnimationFrame(rafId);
  }, [
    treeData,
    resolvedNodes,
    camera,
    allocated,
    startNodeId,
    hoverPathSet,
    hoveredId,
    searchMatchSet,
    ascObj,
    className,
    ascendancy,
    iconsManifest,
    iconSprite,
    attributeChoices,
  ]);

  // Resize observer to redraw when container resizes
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      setCamera((c) => ({ ...c }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
    setCamera((prev) => {
      const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, prev.zoom * factor));
      const wx = (sx - rect.width / 2) / prev.zoom + prev.x;
      const wy = (sy - rect.height / 2) / prev.zoom + prev.y;
      const nextX = wx - (sx - rect.width / 2) / nextZoom;
      const nextY = wy - (sy - rect.height / 2) / nextZoom;
      return { x: nextX, y: nextY, zoom: nextZoom };
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    setAttrPicker(null);
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      dragging: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      camX: camera.x,
      camY: camera.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    tooltipCoordsRef.current = { x: e.clientX, y: e.clientY };
    if (tooltipRef.current) {
      tooltipRef.current.style.left = `${Math.min(e.clientX + 16, window.innerWidth - 320)}px`;
      tooltipRef.current.style.top = `${Math.min(e.clientY + 16, window.innerHeight - 240)}px`;
    }
    if (dragRef.current.dragging) {
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      if (Math.hypot(dx, dy) > 4) {
        dragRef.current.moved = true;
      }
      setCamera((prev) => ({
        ...prev,
        x: dragRef.current.camX - dx / prev.zoom,
        y: dragRef.current.camY - dy / prev.zoom,
      }));
      return;
    }

    const hit = findNodeAtScreen(e.clientX, e.clientY);
    setHoveredId((prev) => (prev === hit ? prev : hit));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    const wasMoved = dragRef.current.moved;
    dragRef.current.dragging = false;
    setIsDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (wasMoved || !treeData || !startNodeId) return;

    const hit = findNodeAtScreen(e.clientX, e.clientY);
    if (!hit || hit === startNodeId) return;

    if (allocated.has(hit)) {
      const targetNode = resolveNodeForClass(hit, treeData, className, ascendancy);
      if (targetNode && isGenericAttributeNode(targetNode)) {
        setAttrPicker({ nodeId: hit, x: e.clientX, y: e.clientY });
        return;
      }

      const next = new Set(allocated);
      next.delete(hit);
      const pruned = pruneDisconnected(startNodeId, next, adjacency);
      const nextChoices = pruneAttributeChoices(pruned, attributeChoices);
      setAllocated(pruned);
      setAttributeChoices(nextChoices);
      commitTreeChange(className, ascendancy, pruned, nextChoices);
      return;
    }

    const path = findShortestPath(startNodeId, hit, allocated, adjacency, treeData, ascObj?.id);
    if (path.length === 0) return;

    const targetNode = resolveNodeForClass(hit, treeData, className, ascendancy);
    if (targetNode && isGenericAttributeNode(targetNode)) {
      setAttrPicker({
        nodeId: hit,
        x: e.clientX,
        y: e.clientY,
        pendingPath: path,
      });
      return;
    }

    const nextAllocated = new Set(allocated);
    for (const id of path) nextAllocated.add(id);
    setAllocated(nextAllocated);
    commitTreeChange(className, ascendancy, nextAllocated, attributeChoices);
  };

  const handleContextMenu = (e: React.MouseEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    if (!treeData || !startNodeId) return;
    const hit = findNodeAtScreen(e.clientX, e.clientY);
    if (!hit || hit === startNodeId) {
      setAttrPicker(null);
      return;
    }
    const node = resolveNodeForClass(hit, treeData, className, ascendancy);
    if (!node || !isGenericAttributeNode(node)) return;

    if (allocated.has(hit)) {
      setAttrPicker({ nodeId: hit, x: e.clientX, y: e.clientY });
      return;
    }
    const path = findShortestPath(startNodeId, hit, allocated, adjacency, treeData, ascObj?.id);
    if (path.length > 0) {
      setAttrPicker({ nodeId: hit, x: e.clientX, y: e.clientY, pendingPath: path });
    }
  };

  const handleSelectAttributeChoice = (choice: AttributeChoice) => {
    if (!attrPicker) return;
    const { nodeId, pendingPath } = attrPicker;
    const nextAllocated = new Set(allocated);
    if (pendingPath && pendingPath.length > 0) {
      for (const id of pendingPath) nextAllocated.add(id);
      setAllocated(nextAllocated);
    }
    const nextChoices = { ...attributeChoices, [nodeId]: choice };
    setAttributeChoices(nextChoices);
    setAttrPicker(null);
    commitTreeChange(className, ascendancy, nextAllocated, nextChoices);
  };

  const handleRemoveAttributeNode = () => {
    if (!attrPicker || !startNodeId) return;
    const { nodeId } = attrPicker;
    const next = new Set(allocated);
    next.delete(nodeId);
    const pruned = pruneDisconnected(startNodeId, next, adjacency);
    const nextChoices = pruneAttributeChoices(pruned, attributeChoices);
    setAllocated(pruned);
    setAttributeChoices(nextChoices);
    setAttrPicker(null);
    commitTreeChange(className, ascendancy, pruned, nextChoices);
  };

  const hoveredNode = useMemo(() => {
    if (!hoveredId) return undefined;
    if (resolvedNodes) return resolvedNodes.get(hoveredId);
    if (!treeData) return undefined;
    return resolveNodeForClass(hoveredId, treeData, className, ascendancy);
  }, [resolvedNodes, treeData, hoveredId, className, ascendancy]);

  const handleJumpNextSearch = () => {
    if (searchMatches.length === 0) return;
    const idx = searchCursor % searchMatches.length;
    focusNode(searchMatches[idx], 0.12);
    setSearchCursor((idx + 1) % searchMatches.length);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal modal-tree" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header tree-header">
          <div className="tree-title-group">
            <Sparkles size={15} className="accent-text" />
            <span>{t('skillTree.title')}</span>
            <span className="tree-points-pill">
              {t('skillTree.pointsAllocated', { count: summary.pointsUsed })}
            </span>
          </div>

          <div className="tree-toolbar-controls">
            <select
              value={className}
              onChange={(e) => handleClassChange(e.target.value)}
              title={t('skillTree.classSelect')}
            >
              {(treeData?.classes ?? []).map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={ascendancy}
              onChange={(e) => handleAscendancyChange(e.target.value)}
              title={t('skillTree.ascendancySelect')}
            >
              <option value="None">{t('skillTree.noAscendancy')}</option>
              {availableAscendancies.map((a) => (
                <option key={a.id} value={a.name}>
                  {a.name}
                </option>
              ))}
            </select>

            <div className="search-box tree-search-box">
              <Search size={13} className="search-icon" />
              <input
                type="text"
                placeholder={t('skillTree.searchPlaceholder')}
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchCursor(0);
                }}
                onKeyDown={(e) => e.key === 'Enter' && handleJumpNextSearch()}
              />
              {searchMatches.length > 0 && (
                <button
                  className="tree-match-badge"
                  onClick={handleJumpNextSearch}
                  title={t('skillTree.jumpNextMatch')}
                >
                  {searchMatches.length} <ChevronRight size={12} />
                </button>
              )}
            </div>

            <button
              className="icon-btn"
              onClick={() => setShowSummary((s) => !s)}
              title={t('skillTree.toggleSummary')}
            >
              {showSummary ? <PanelRightClose size={15} /> : <PanelRightOpen size={15} />}
            </button>
            <button className="icon-btn" onClick={onClose} title={t('common.close')}>
              <X size={15} />
            </button>
          </div>
        </div>

        <div className="tree-body">
          <div className="tree-canvas-wrap" ref={containerRef}>
            {!treeData && !loadError && (
              <div className="tree-loading">{t('skillTree.loadingTree')}</div>
            )}
            {loadError && (
              <div className="tree-loading error">
                {t('skillTree.loadError', { error: loadError })}
              </div>
            )}

            <canvas
              ref={canvasRef}
              className="tree-canvas"
              onWheel={handleWheel}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onContextMenu={handleContextMenu}
              onPointerLeave={() => {
                dragRef.current.dragging = false;
                setHoveredId(null);
              }}
            />

            <div className="tree-zoom-controls">
              <button
                className="icon-btn"
                onClick={() =>
                  setCamera((c) => ({ ...c, zoom: Math.min(MAX_ZOOM, c.zoom * 1.25) }))
                }
                title={t('skillTree.zoomIn')}
              >
                <Plus size={14} />
              </button>
              <button
                className="icon-btn"
                onClick={() =>
                  setCamera((c) => ({ ...c, zoom: Math.max(MIN_ZOOM, c.zoom / 1.25) }))
                }
                title={t('skillTree.zoomOut')}
              >
                <Minus size={14} />
              </button>
              <button
                className="icon-btn"
                onClick={() => startNodeId && focusNode(startNodeId, INITIAL_ZOOM)}
                title={t('skillTree.centerOnStart')}
              >
                <Compass size={14} />
              </button>
              {initialBuildNodesRef.current.length > 0 && (
                <button
                  className="btn btn-sm"
                  onClick={handleRestoreBuildNodes}
                  title={t('skillTree.loadBuildNodes')}
                >
                  PoB2 ({initialBuildNodesRef.current.length})
                </button>
              )}
              <button
                className="icon-btn"
                onClick={handleResetTree}
                title={t('skillTree.resetTree')}
              >
                <RotateCcw size={14} />
              </button>
            </div>

            {attrPicker && treeData && (() => {
              const pickerNode = resolveNodeForClass(
                attrPicker.nodeId,
                treeData,
                className,
                ascendancy
              );
              const amount = pickerNode ? getGenericAttributeAmount(pickerNode) : 5;
              const currentChoice = attributeChoices[attrPicker.nodeId];
              const isAllocatedPicker = !attrPicker.pendingPath;
              return (
                <div
                  className="tree-attr-picker"
                  style={{
                    left: Math.min(attrPicker.x + 12, window.innerWidth - 230),
                    top: Math.min(attrPicker.y + 12, window.innerHeight - (isAllocatedPicker ? 200 : 160)),
                  }}
                  onClick={(e) => e.stopPropagation()}
                  onPointerDown={(e) => e.stopPropagation()}
                >
                  <div className="tree-attr-picker-head">
                    <span>{t('skillTree.chooseAttribute')}</span>
                    <button
                      className="icon-btn"
                      onClick={() => setAttrPicker(null)}
                      title={t('common.close')}
                    >
                      <X size={12} />
                    </button>
                  </div>
                  <div className="tree-attr-picker-options">
                    {(['str', 'dex', 'int'] as AttributeChoice[]).map((attr) => (
                      <button
                        key={attr}
                        className={`tree-attr-picker-btn ${attr}${currentChoice === attr ? ' active' : ''}`}
                        onClick={() => handleSelectAttributeChoice(attr)}
                      >
                        <span className="tree-attr-picker-code">{attr.toUpperCase()}</span>
                        <span className="tree-attr-picker-val">+{amount}</span>
                      </button>
                    ))}
                  </div>
                  {isAllocatedPicker && (
                    <button
                      type="button"
                      className="tree-attr-picker-remove"
                      onClick={handleRemoveAttributeNode}
                    >
                      {t('skillTree.removeNode')}
                    </button>
                  )}
                </div>
              );
            })()}

            {hoveredNode && !attrPicker && !isDragging && (
              <div
                ref={tooltipRef}
                className="tree-tooltip"
                style={{
                  left: Math.min(tooltipCoordsRef.current.x + 16, window.innerWidth - 320),
                  top: Math.min(tooltipCoordsRef.current.y + 16, window.innerHeight - 240),
                }}
              >
                <div className="tree-tooltip-head">
                  <span className="tree-tooltip-name">
                    {hoveredNode.name || t('skillTree.unnamedNode')}
                  </span>
                  <span className="tree-tooltip-kind">
                    {hoveredNode.isKeystone
                      ? 'Keystone'
                      : hoveredNode.isNotable
                        ? 'Notable'
                        : hoveredNode.isJewelSocket
                          ? 'Jewel Socket'
                          : hoveredNode.classStartIndex
                            ? 'Start'
                            : 'Passive'}
                  </span>
                </div>
                {isGenericAttributeNode(hoveredNode) ? (
                  <ul className="tree-tooltip-stats">
                    <li>
                      {formatAttributeChoiceStat(
                        getGenericAttributeAmount(hoveredNode),
                        attributeChoices[hoveredNode.idStr]
                      )}
                    </li>
                  </ul>
                ) : (
                  hoveredNode.stats.length > 0 && (
                    <ul className="tree-tooltip-stats">
                      {hoveredNode.stats.map((s, idx) => (
                        <li key={idx}>{formatSkillStat(s)}</li>
                      ))}
                    </ul>
                  )
                )}
                {hoveredNode.flavourText && hoveredNode.flavourText.length > 0 && (
                  <p className="tree-tooltip-flavour">{hoveredNode.flavourText.join(' ')}</p>
                )}
                {!hoveredNode.classStartIndex && (
                  <div className="tree-tooltip-hint">
                    {allocated.has(hoveredNode.idStr) ? (
                      isGenericAttributeNode(hoveredNode) ? (
                        <div>{t('skillTree.clickToEditAttribute')}</div>
                      ) : (
                        <div>{t('skillTree.clickToRefund')}</div>
                      )
                    ) : hoverPath.length > 0 ? (
                      isGenericAttributeNode(hoveredNode) ? (
                        t('skillTree.clickToChooseAttribute', { count: hoverPath.length })
                      ) : (
                        t('skillTree.clickToAllocate', { count: hoverPath.length })
                      )
                    ) : (
                      t('skillTree.unreachable')
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {showSummary && (
            <aside className="tree-summary-panel">
              <div className="tree-attrs-row">
                <div className="tree-attr str">
                  <span>STR</span>
                  <strong>{summary.str}</strong>
                </div>
                <div className="tree-attr dex">
                  <span>DEX</span>
                  <strong>{summary.dex}</strong>
                </div>
                <div className="tree-attr int">
                  <span>INT</span>
                  <strong>{summary.int}</strong>
                </div>
              </div>

              {searchMatches.length > 0 && (
                <div className="tree-summary-section">
                  <div className="section-label">
                    {t('skillTree.searchResults', { count: searchMatches.length })}
                  </div>
                  <div className="tree-search-results">
                    {searchMatches.slice(0, 40).map((id) => {
                      const n = treeData
                        ? resolveNodeForClass(id, treeData, className, ascendancy)
                        : undefined;
                      if (!n) return null;
                      return (
                        <button
                          key={id}
                          className="tree-search-item"
                          onClick={() => focusNode(id, 0.14)}
                        >
                          <span className="tree-search-item-name">{n.name || id}</span>
                          {n.stats[0] && (
                            <span className="tree-search-item-stat">
                              {formatSkillStat(n.stats[0])}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {allocatedAttributeNodes.length > 0 && (
                <div className="tree-summary-section">
                  <div className="section-label">
                    {t('skillTree.attributeNodes', { count: allocatedAttributeNodes.length })}
                  </div>
                  <div className="tree-attr-node-list">
                    {allocatedAttributeNodes.map(({ idStr, amount, choice }) => (
                      <div key={idStr} className="tree-attr-node-row">
                        <button
                          className="tree-attr-node-focus"
                          onClick={() => focusNode(idStr, 0.14)}
                          title={`#${idStr}`}
                        >
                          +{amount}
                        </button>
                        <div className="tree-attr-node-pills">
                          {(['str', 'dex', 'int'] as AttributeChoice[]).map((attr) => (
                            <button
                              key={attr}
                              className={`tree-attr-pill ${attr}${choice === attr ? ' active' : ''}`}
                              onClick={() =>
                                setAttributeChoices((prev) => ({ ...prev, [idStr]: attr }))
                              }
                            >
                              {attr.toUpperCase()}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="tree-summary-section">
                <div className="section-label">{t('skillTree.allocatedStats')}</div>
                {summary.stats.length === 0 ? (
                  <p className="empty-state">{t('skillTree.noNodesAllocated')}</p>
                ) : (
                  <ul className="tree-stats-list">
                    {summary.stats.map((line, i) => (
                      <li key={i}>{line}</li>
                    ))}
                  </ul>
                )}
              </div>
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}
