export interface SkillTreeNode {
  skill: number;
  name: string;
  stats: string[];
  x: number;
  y: number;
  out: string[];
  in: string[];
  isKeystone?: boolean;
  isNotable?: boolean;
  isJewelSocket?: boolean;
  isMastery?: boolean;
  isAscendancyStart?: boolean;
  ascendancyId?: string;
  classStartIndex?: number[];
  hideConnection?: boolean;
  flavourText?: string[];
  grantedStrength?: number;
  grantedDexterity?: number;
  grantedIntelligence?: number;
  isGenericAttribute?: boolean;
}

export interface SkillTreeOverride {
  skill: number;
  name: string;
  stats: string[];
  isNotable?: boolean;
  isKeystone?: boolean;
}

export interface SkillTreeAscendancy {
  id: string;
  name: string;
  flavourText?: string;
  overridePairs: Record<string, number>;
}

export interface SkillTreeClass {
  name: string;
  base_str: number;
  base_dex: number;
  base_int: number;
  overridePairs: Record<string, number>;
  ascendancies: SkillTreeAscendancy[];
}

export interface SkillTreeData {
  tree: string;
  bounds: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
  };
  classes: SkillTreeClass[];
  nodes: Record<string, SkillTreeNode>;
  skillOverrides: Record<string, SkillTreeOverride>;
}

export interface ResolvedNode extends SkillTreeNode {
  idStr: string;
}

export type AttributeChoice = 'str' | 'dex' | 'int';

export interface TreeStatsSummary {
  pointsUsed: number;
  str: number;
  dex: number;
  int: number;
  stats: string[];
}

/**
 * Returns true if the node is a generic "+X to any Attribute" travel node.
 */
export function isGenericAttributeNode(node: SkillTreeNode): boolean {
  if (node.isGenericAttribute) return true;
  return node.stats.some((s) => /\+?\d+\s+to\s+any\s+Attribute/i.test(formatSkillStat(s)));
}

/**
 * Extracts the numeric attribute bonus from a generic attribute node (default 5).
 */
export function getGenericAttributeAmount(node: SkillTreeNode): number {
  for (const raw of node.stats) {
    const m = formatSkillStat(raw).match(/\+?(\d+)\s+to\s+any\s+Attribute/i);
    if (m) return Number(m[1]) || 5;
  }
  return 5;
}

const ATTRIBUTE_LABELS: Record<AttributeChoice, string> = {
  str: 'Strength',
  dex: 'Dexterity',
  int: 'Intelligence',
};

export function formatAttributeChoiceStat(amount: number, choice?: AttributeChoice): string {
  if (!choice) return `+${amount} to any Attribute`;
  return `+${amount} to ${ATTRIBUTE_LABELS[choice]}`;
}

/**
 * Strips PoE2 bracket markup like `[EnergyShield|Energy Shield]` or `[Shock]`
 * into clean human-readable text.
 */
export function formatSkillStat(raw: string): string {
  return raw.replace(/\[([^\]|]+)\|([^\]]+)\]/g, '$2').replace(/\[([^\]]+)\]/g, '$1');
}

export function findClassIndex(tree: SkillTreeData, className: string): number {
  const lower = className.trim().toLowerCase();
  const idx = tree.classes.findIndex((c) => c.name.toLowerCase() === lower);
  return idx >= 0 ? idx : 1; // Default to Witch if unknown
}

export function findClassStartNodeId(tree: SkillTreeData, className: string): string | null {
  const classIdx = findClassIndex(tree, className);
  for (const [idStr, node] of Object.entries(tree.nodes)) {
    if (node.classStartIndex?.includes(classIdx)) {
      return idStr;
    }
  }
  return null;
}

export function findAscendancyObj(
  tree: SkillTreeData,
  className: string,
  ascendancyName: string
): SkillTreeAscendancy | undefined {
  if (!ascendancyName || ascendancyName === 'None') return undefined;
  const cls = tree.classes[findClassIndex(tree, className)];
  if (!cls) return undefined;
  const lower = ascendancyName.trim().toLowerCase();
  return cls.ascendancies.find((a) => a.name.toLowerCase() === lower);
}

/**
 * Resolves a node with class/ascendancy `overridePairs` applied.
 */
export function resolveNodeForClass(
  nodeId: string,
  tree: SkillTreeData,
  className: string,
  ascendancyName = 'None'
): ResolvedNode | undefined {
  const base = tree.nodes[nodeId];
  if (!base) return undefined;

  const cls = tree.classes[findClassIndex(tree, className)];
  const asc = findAscendancyObj(tree, className, ascendancyName);
  const overrideId = asc?.overridePairs?.[nodeId] ?? cls?.overridePairs?.[nodeId];

  if (overrideId !== undefined) {
    const ov = tree.skillOverrides[String(overrideId)];
    if (ov) {
      return {
        ...base,
        idStr: nodeId,
        skill: ov.skill ?? base.skill,
        name: ov.name || base.name,
        stats: ov.stats || base.stats,
        isNotable: ov.isNotable ?? base.isNotable,
        isKeystone: ov.isKeystone ?? base.isKeystone,
        isGenericAttribute: undefined,
      };
    }
  }

  return { ...base, idStr: nodeId };
}

export interface SkillTreeSpatialIndex {
  cellSize: number;
  cells: Map<string, string[]>;
}

const SPATIAL_CELL_SIZE = 500;

/**
 * Builds a uniform 2D grid spatial index for fast O(1) cursor hit-testing.
 */
export function buildSpatialIndex(
  tree: SkillTreeData,
  cellSize = SPATIAL_CELL_SIZE
): SkillTreeSpatialIndex {
  const cells = new Map<string, string[]>();
  for (const [idStr, node] of Object.entries(tree.nodes)) {
    if (node.isMastery) continue;
    const cx = Math.floor(node.x / cellSize);
    const cy = Math.floor(node.y / cellSize);
    const key = `${cx},${cy}`;
    let bucket = cells.get(key);
    if (!bucket) {
      bucket = [];
      cells.set(key, bucket);
    }
    bucket.push(idStr);
  }
  return { cellSize, cells };
}

/**
 * Returns candidate node IDs in the 3x3 cell neighborhood around world (wx, wy).
 */
export function querySpatialIndex(
  index: SkillTreeSpatialIndex,
  wx: number,
  wy: number
): string[] {
  const cx = Math.floor(wx / index.cellSize);
  const cy = Math.floor(wy / index.cellSize);
  const candidates: string[] = [];
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      const bucket = index.cells.get(`${cx + dx},${cy + dy}`);
      if (bucket) {
        for (const id of bucket) candidates.push(id);
      }
    }
  }
  return candidates;
}

/**
 * Pre-resolves all nodes for a given class and ascendancy to avoid repeated lookups per frame.
 */
export function buildResolvedNodeMap(
  tree: SkillTreeData,
  className: string,
  ascendancyName = 'None'
): Map<string, ResolvedNode> {
  const cls = tree.classes[findClassIndex(tree, className)];
  const asc = findAscendancyObj(tree, className, ascendancyName);
  const map = new Map<string, ResolvedNode>();

  for (const [nodeId, base] of Object.entries(tree.nodes)) {
    const overrideId = asc?.overridePairs?.[nodeId] ?? cls?.overridePairs?.[nodeId];
    if (overrideId !== undefined) {
      const ov = tree.skillOverrides[String(overrideId)];
      if (ov) {
        map.set(nodeId, {
          ...base,
          idStr: nodeId,
          skill: ov.skill ?? base.skill,
          name: ov.name || base.name,
          stats: ov.stats || base.stats,
          isNotable: ov.isNotable ?? base.isNotable,
          isKeystone: ov.isKeystone ?? base.isKeystone,
        });
        continue;
      }
    }
    map.set(nodeId, { ...base, idStr: nodeId });
  }
  return map;
}

/**
 * Builds an undirected adjacency list of node IDs, ignoring hidden connections.
 */
export function buildAdjacency(tree: SkillTreeData): Map<string, string[]> {
  const adj = new Map<string, Set<string>>();

  const ensure = (id: string) => {
    let set = adj.get(id);
    if (!set) {
      set = new Set<string>();
      adj.set(id, set);
    }
    return set;
  };

  for (const [idStr, node] of Object.entries(tree.nodes)) {
    if (node.hideConnection) continue;
    ensure(idStr);
    for (const target of node.out) {
      const targetNode = tree.nodes[target];
      if (!targetNode || targetNode.hideConnection) continue;
      ensure(idStr).add(target);
      ensure(target).add(idStr);
    }
  }

  const result = new Map<string, string[]>();
  for (const [k, set] of adj.entries()) {
    result.set(k, Array.from(set));
  }
  return result;
}

/**
 * Finds the shortest path of unallocated nodes from the currently allocated tree
 * (or class start node) to `targetId`.
 */
export function findShortestPath(
  startId: string,
  targetId: string,
  allocated: Set<string>,
  adjacency: Map<string, string[]>,
  tree: SkillTreeData,
  allowedAscendancyId?: string
): string[] {
  if (allocated.has(targetId)) return [];
  const targetNode = tree.nodes[targetId];
  if (!targetNode || targetNode.isMastery) return [];
  if (
    targetNode.ascendancyId &&
    allowedAscendancyId &&
    targetNode.ascendancyId !== allowedAscendancyId
  ) {
    return [];
  }

  const roots = allocated.size > 0 ? Array.from(allocated) : [startId];
  const visited = new Set<string>(roots);
  const parent = new Map<string, string>();
  const queue: string[] = [...roots];

  let found = false;
  let head = 0;
  while (head < queue.length) {
    const curr = queue[head++];
    if (curr === targetId) {
      found = true;
      break;
    }
    const neighbors = adjacency.get(curr) ?? [];
    for (const next of neighbors) {
      if (visited.has(next)) continue;
      const nextNode = tree.nodes[next];
      if (!nextNode || nextNode.isMastery) continue;
      // Do not traverse through other class start nodes
      if (nextNode.classStartIndex && next !== startId) continue;
      // Restrict ascendancy traversal to selected ascendancy (if any)
      if (
        nextNode.ascendancyId &&
        (!allowedAscendancyId || nextNode.ascendancyId !== allowedAscendancyId)
      ) {
        continue;
      }
      visited.add(next);
      parent.set(next, curr);
      queue.push(next);
    }
  }

  if (!found) return [];

  const path: string[] = [];
  let cur: string | undefined = targetId;
  while (cur && !allocated.has(cur)) {
    path.push(cur);
    cur = parent.get(cur);
  }
  return path.reverse();
}

/**
 * Returns the subset of `allocated` still connected to `startId`.
 */
export function pruneDisconnected(
  startId: string,
  allocated: Set<string>,
  adjacency: Map<string, string[]>
): Set<string> {
  if (!allocated.has(startId)) {
    // Allow keeping startId implicitly if it was not in allocated
    const reachable = new Set<string>();
    const queue = [startId];
    const visited = new Set<string>([startId]);
    let head = 0;
    while (head < queue.length) {
      const curr = queue[head++];
      for (const next of adjacency.get(curr) ?? []) {
        if (!visited.has(next) && allocated.has(next)) {
          visited.add(next);
          reachable.add(next);
          queue.push(next);
        }
      }
    }
    return reachable;
  }

  const reachable = new Set<string>([startId]);
  const queue = [startId];
  let head = 0;
  while (head < queue.length) {
    const curr = queue[head++];
    for (const next of adjacency.get(curr) ?? []) {
      if (!reachable.has(next) && allocated.has(next)) {
        reachable.add(next);
        queue.push(next);
      }
    }
  }
  return reachable;
}

export function summarizeTreeStats(
  allocated: Set<string>,
  tree: SkillTreeData,
  className: string,
  ascendancyName = 'None',
  attributeChoices?: Record<string, AttributeChoice>
): TreeStatsSummary {
  const cls = tree.classes[findClassIndex(tree, className)];
  let str = cls?.base_str ?? 0;
  let dex = cls?.base_dex ?? 0;
  let int = cls?.base_int ?? 0;
  let pointsUsed = 0;

  const statLines: string[] = [];

  for (const idStr of allocated) {
    const node = resolveNodeForClass(idStr, tree, className, ascendancyName);
    if (!node || node.classStartIndex) continue;
    pointsUsed += 1;
    if (node.grantedStrength) str += node.grantedStrength;
    if (node.grantedDexterity) dex += node.grantedDexterity;
    if (node.grantedIntelligence) int += node.grantedIntelligence;

    if (isGenericAttributeNode(node)) {
      const amount = getGenericAttributeAmount(node);
      const choice = attributeChoices?.[idStr];
      if (choice === 'str') str += amount;
      else if (choice === 'dex') dex += amount;
      else if (choice === 'int') int += amount;

      statLines.push(formatAttributeChoiceStat(amount, choice));
      continue;
    }

    for (const rawStat of node.stats) {
      const formatted = formatSkillStat(rawStat);
      for (const line of formatted.split('\n')) {
        const trimmed = line.trim();
        if (trimmed) statLines.push(trimmed);
      }
    }
  }

  // Group identical stat lines with count
  const counts = new Map<string, number>();
  for (const line of statLines) {
    counts.set(line, (counts.get(line) ?? 0) + 1);
  }

  const stats = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([text, count]) => (count > 1 ? `${text} (×${count})` : text));

  return { pointsUsed, str, dex, int, stats };
}

export function searchTreeNodes(
  query: string,
  tree: SkillTreeData,
  className: string,
  ascendancyName = 'None'
): string[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const matches: string[] = [];
  for (const idStr of Object.keys(tree.nodes)) {
    const node = resolveNodeForClass(idStr, tree, className, ascendancyName);
    if (!node || node.isMastery || node.classStartIndex) continue;
    const nameMatch = node.name.toLowerCase().includes(q);
    const statMatch = node.stats.some((s) => formatSkillStat(s).toLowerCase().includes(q));
    if (nameMatch || statMatch) {
      matches.push(idStr);
    }
  }
  return matches;
}

let cachedSkillTreeData: SkillTreeData | null = null;
let inflightSkillTreePromise: Promise<SkillTreeData> | null = null;

/**
 * Returns the cached skill tree data synchronously if already loaded.
 */
export function getCachedSkillTreeData(): SkillTreeData | null {
  return cachedSkillTreeData;
}

/**
 * Fetches and caches `/data/poe2-skilltree.json` in memory so both
 * the stat calculator and the SkillTreeModal share a single instance.
 */
export function loadSkillTreeData(): Promise<SkillTreeData> {
  if (cachedSkillTreeData) return Promise.resolve(cachedSkillTreeData);
  if (!inflightSkillTreePromise) {
    inflightSkillTreePromise = fetch('/data/poe2-skilltree.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<SkillTreeData>;
      })
      .then((data) => {
        cachedSkillTreeData = data;
        return data;
      })
      .catch((err) => {
        inflightSkillTreePromise = null;
        throw err;
      });
  }
  return inflightSkillTreePromise;
}
