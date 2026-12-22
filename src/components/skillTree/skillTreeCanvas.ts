import {
  AttributeChoice,
  ResolvedNode,
  SkillTreeData,
  isGenericAttributeNode,
  resolveNodeForClass,
} from '../../lib/skillTree';

export interface Camera {
  x: number; // world x at center of canvas
  y: number; // world y at center of canvas
  zoom: number; // pixels per world unit
}

export interface SkillTreeIconsManifest {
  sprite: string;
  tileSize: number;
  cols: number;
  count: number;
  icons: Record<string, number>;
}

export interface AttrPickerState {
  nodeId: string;
  x: number;
  y: number;
  pendingPath?: string[];
}

export const ATTR_COLORS: Record<AttributeChoice, string> = {
  str: '#f87171',
  dex: '#4ade80',
  int: '#60a5fa',
};

export const ATTR_SHORT: Record<AttributeChoice, string> = {
  str: 'S',
  dex: 'D',
  int: 'I',
};

export const MIN_ZOOM = 0.018;
export const MAX_ZOOM = 0.35;
export const INITIAL_ZOOM = 0.055;

export function getNodeRadius(node: {
  isKeystone?: boolean;
  isNotable?: boolean;
  isJewelSocket?: boolean;
  isAscendancyStart?: boolean;
  classStartIndex?: number[];
}): number {
  if (node.classStartIndex) return 95;
  if (node.isKeystone) return 78;
  if (node.isNotable || node.isAscendancyStart) return 58;
  if (node.isJewelSocket) return 52;
  return 34;
}

export interface DrawSkillTreeParams {
  canvas: HTMLCanvasElement;
  container: HTMLElement;
  treeData: SkillTreeData;
  resolvedNodes?: Map<string, ResolvedNode>;
  camera: Camera;
  allocated: Set<string>;
  startNodeId: string | null;
  hoverPathSet: Set<string>;
  hoveredId: string | null;
  searchMatchSet: Set<string>;
  ascendancyId?: string;
  className: string;
  ascendancy: string;
  iconsManifest: SkillTreeIconsManifest | null;
  iconSprite: ImageBitmap | null;
  attributeChoices: Record<string, AttributeChoice>;
}

let cachedBgCanvas: HTMLCanvasElement | null = null;
let cachedBgWidth = 0;
let cachedBgHeight = 0;

function getBackgroundCanvas(width: number, height: number): HTMLCanvasElement {
  if (cachedBgCanvas && cachedBgWidth === width && cachedBgHeight === height) {
    return cachedBgCanvas;
  }
  const offscreen = cachedBgCanvas ?? document.createElement('canvas');
  offscreen.width = width;
  offscreen.height = height;
  const bctx = offscreen.getContext('2d');
  if (bctx) {
    bctx.fillStyle = '#0b0e14';
    bctx.fillRect(0, 0, width, height);
    const grad = bctx.createRadialGradient(
      width / 2,
      height / 2,
      40,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.7
    );
    grad.addColorStop(0, 'rgba(30, 41, 59, 0.22)');
    grad.addColorStop(1, 'rgba(6, 8, 12, 0.75)');
    bctx.fillStyle = grad;
    bctx.fillRect(0, 0, width, height);
  }
  cachedBgCanvas = offscreen;
  cachedBgWidth = width;
  cachedBgHeight = height;
  return offscreen;
}

export function drawSkillTreeCanvas({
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
  ascendancyId,
  className,
  ascendancy,
  iconsManifest,
  iconSprite,
  attributeChoices,
}: DrawSkillTreeParams): void {
  const dpr = window.devicePixelRatio || 1;
  const width = container.clientWidth;
  const height = container.clientHeight;
  if (width === 0 || height === 0) return;

  if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.save();
  ctx.scale(dpr, dpr);

  // Cached background + radial vignette
  ctx.drawImage(getBackgroundCanvas(width, height), 0, 0);

  // World transform
  ctx.translate(width / 2, height / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);

  const halfW = width / (2 * camera.zoom) + 300;
  const halfH = height / (2 * camera.zoom) + 300;
  const minVisX = camera.x - halfW;
  const maxVisX = camera.x + halfW;
  const minVisY = camera.y - halfH;
  const maxVisY = camera.y + halfH;

  // 1. Batch and Draw Edges by style
  const dimmedEdges: number[] = [];
  const normalEdges: number[] = [];
  const previewEdges: number[] = [];
  const allocatedEdges: number[] = [];

  for (const [idStr, node] of Object.entries(treeData.nodes)) {
    if (node.hideConnection) continue;
    const isIdAlloc = allocated.has(idStr) || idStr === startNodeId;
    const isIdHover = hoverPathSet.has(idStr);

    for (const targetId of node.out) {
      const target = treeData.nodes[targetId];
      if (!target || target.hideConnection) continue;

      if (
        Math.max(node.x, target.x) < minVisX ||
        Math.min(node.x, target.x) > maxVisX ||
        Math.max(node.y, target.y) < minVisY ||
        Math.min(node.y, target.y) > maxVisY
      ) {
        continue;
      }

      const isTargetAlloc = allocated.has(targetId) || targetId === startNodeId;
      if (isIdAlloc && isTargetAlloc) {
        allocatedEdges.push(node.x, node.y, target.x, target.y);
      } else {
        const isTargetHover = hoverPathSet.has(targetId);
        const isPreviewEdge =
          (isIdHover || isIdAlloc) &&
          (isTargetHover || isTargetAlloc) &&
          (isIdHover || isTargetHover);
        if (isPreviewEdge) {
          previewEdges.push(node.x, node.y, target.x, target.y);
        } else {
          const dimmedAsc =
            (node.ascendancyId && node.ascendancyId !== ascendancyId) ||
            (target.ascendancyId && target.ascendancyId !== ascendancyId);
          if (dimmedAsc) {
            dimmedEdges.push(node.x, node.y, target.x, target.y);
          } else {
            normalEdges.push(node.x, node.y, target.x, target.y);
          }
        }
      }
    }
  }

  const drawEdgeBatch = (coords: number[], strokeStyle: string, lineWidth: number) => {
    if (coords.length === 0) return;
    ctx.beginPath();
    for (let i = 0; i < coords.length; i += 4) {
      ctx.moveTo(coords[i], coords[i + 1]);
      ctx.lineTo(coords[i + 2], coords[i + 3]);
    }
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  };

  const baseEdgeWidth = Math.max(7, 1.0 / camera.zoom);
  drawEdgeBatch(dimmedEdges, 'rgba(71, 85, 105, 0.22)', baseEdgeWidth);
  drawEdgeBatch(normalEdges, 'rgba(100, 116, 139, 0.45)', baseEdgeWidth);
  drawEdgeBatch(previewEdges, '#38bdf8', Math.max(14, 1.8 / camera.zoom));
  drawEdgeBatch(allocatedEdges, '#2eb8a6', Math.max(18, 2.2 / camera.zoom));

  // 2. Draw Nodes
  for (const [idStr, node] of Object.entries(treeData.nodes)) {
    if (node.isMastery) continue;
    if (node.x < minVisX || node.x > maxVisX || node.y < minVisY || node.y > maxVisY) {
      continue;
    }

    const r = getNodeRadius(node);
    const isStart = idStr === startNodeId;
    const isAlloc = allocated.has(idStr) || isStart;
    const isPreview = hoverPathSet.has(idStr);
    const isHovered = hoveredId === idStr;
    const isSearchHit = searchMatchSet.has(idStr);
    const isOtherAsc = Boolean(node.ascendancyId && node.ascendancyId !== ascendancyId);

    ctx.save();
    ctx.translate(node.x, node.y);
    if (isOtherAsc && !isAlloc) {
      ctx.globalAlpha = 0.28;
    }

    if (isSearchHit) {
      ctx.beginPath();
      ctx.arc(0, 0, r + 30, 0, Math.PI * 2);
      ctx.strokeStyle = '#5ce0cf';
      ctx.lineWidth = Math.max(12, 2 / camera.zoom);
      ctx.stroke();
    }

    ctx.beginPath();
    if (node.isKeystone || node.isJewelSocket) {
      ctx.moveTo(0, -r);
      ctx.lineTo(r, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r, 0);
      ctx.closePath();
    } else {
      ctx.arc(0, 0, r, 0, Math.PI * 2);
    }

    if (isStart) {
      ctx.fillStyle = '#2eb8a6';
      ctx.strokeStyle = '#99f6e4';
    } else if (isAlloc) {
      const attrChoice = isGenericAttributeNode(node) ? attributeChoices[idStr] : undefined;
      ctx.fillStyle = node.isKeystone ? '#0f766e' : node.isNotable ? '#115e59' : '#134e4a';
      ctx.strokeStyle = attrChoice ? ATTR_COLORS[attrChoice] : '#2eb8a6';
    } else if (isPreview) {
      ctx.fillStyle = '#0c4a6e';
      ctx.strokeStyle = '#38bdf8';
    } else if (node.isKeystone) {
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#94a3b8';
    } else if (node.isNotable) {
      ctx.fillStyle = '#172030';
      ctx.strokeStyle = '#64748b';
    } else {
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#475569';
    }

    ctx.fill();

    const resolvedForIcon =
      resolvedNodes?.get(idStr) ?? resolveNodeForClass(idStr, treeData, className, ascendancy);
    const skillId = resolvedForIcon?.skill ?? node.skill;
    const iconIdx = iconsManifest?.icons[String(skillId)];
    if (iconSprite && iconsManifest && iconIdx !== undefined && !isStart) {
      const { tileSize, cols } = iconsManifest;
      const sx = (iconIdx % cols) * tileSize;
      const sy = Math.floor(iconIdx / cols) * tileSize;
      ctx.save();
      ctx.clip();
      if (!isAlloc && !isPreview) {
        ctx.globalAlpha = isOtherAsc ? 0.22 : 0.65;
      }
      const iconSize = r * 1.92;
      ctx.drawImage(iconSprite, sx, sy, tileSize, tileSize, -iconSize / 2, -iconSize / 2, iconSize, iconSize);
      ctx.restore();
    }

    ctx.lineWidth = isHovered ? Math.max(16, 2.5 / camera.zoom) : Math.max(8, 1.2 / camera.zoom);
    if (isHovered) ctx.strokeStyle = '#f8fafc';
    ctx.stroke();

    if (isAlloc && !isStart && isGenericAttributeNode(node)) {
      const attrChoice = attributeChoices[idStr];
      if (attrChoice && camera.zoom >= 0.035) {
        const badgeR = r * 0.48;
        ctx.beginPath();
        ctx.arc(r * 0.68, r * 0.68, badgeR, 0, Math.PI * 2);
        ctx.fillStyle = '#0b0e14';
        ctx.fill();
        ctx.lineWidth = Math.max(4, 1 / camera.zoom);
        ctx.strokeStyle = ATTR_COLORS[attrChoice];
        ctx.stroke();

        ctx.font = `700 ${Math.round(badgeR * 1.45)}px Inter, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = ATTR_COLORS[attrChoice];
        ctx.fillText(ATTR_SHORT[attrChoice], r * 0.68, r * 0.68 + 1);
        ctx.textBaseline = 'alphabetic';
      }
    }

    if (camera.zoom >= 0.085 && (node.isKeystone || node.isNotable || isStart)) {
      const label = resolvedForIcon?.name || node.name;
      if (label) {
        ctx.font = `600 ${Math.round(13 / camera.zoom)}px Inter, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = isAlloc ? '#fde68a' : '#cbd5e1';
        ctx.fillText(label, 0, r + Math.round(16 / camera.zoom));
      }
    }

    ctx.restore();
  }

  ctx.restore();
}
