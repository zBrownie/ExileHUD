import { ItemIconsMap, resolveItemIconUrl } from './itemIcons';

export interface GemSupportMods {
  cannotCrit?: boolean;
  moreDamagePct?: number;
  moreAttackSpeedPct?: number;
  moreCastSpeedPct?: number;
  moreCritChancePct?: number;
  increasedCritChancePct?: number;
  penetrationPct?: number;
}

export interface GemLevelEntry {
  min?: number;
  max?: number;
  damageType?: 'physical' | 'fire' | 'cold' | 'lightning' | 'chaos';
  supportMods?: GemSupportMods;
}

export interface GemCatalogEntry {
  id: string;
  isSupport: boolean;
  description: string;
  tags: string[];
  castTimeMs?: number;
  baseCritPct?: number;
  levels?: Record<string, GemLevelEntry>;
  supportMods?: GemSupportMods;
}

export interface GemCatalog {
  count: number;
  gems: Record<string, GemCatalogEntry>;
}

export type GemAttributeTone = 'str' | 'dex' | 'int' | 'meta';

let cachedCatalog: GemCatalog | null = null;
let inflightCatalog: Promise<GemCatalog | null> | null = null;
const byIdCache = new WeakMap<Record<string, GemCatalogEntry>, Map<string, GemCatalogEntry>>();

export function getCachedGemCatalog(): GemCatalog | null {
  return cachedCatalog;
}

export async function loadGemCatalog(): Promise<GemCatalog | null> {
  if (cachedCatalog) return cachedCatalog;
  if (inflightCatalog) return inflightCatalog;

  inflightCatalog = (async () => {
    try {
      const resp = await fetch('/data/poe2-gems.json');
      if (!resp.ok) return null;
      const data = (await resp.json()) as GemCatalog;
      if (!data || typeof data.gems !== 'object') return null;
      cachedCatalog = data;
      return data;
    } catch {
      return null;
    } finally {
      inflightCatalog = null;
    }
  })();

  return inflightCatalog;
}

function getByIdMap(gems: Record<string, GemCatalogEntry>): Map<string, GemCatalogEntry> {
  const existing = byIdCache.get(gems);
  if (existing) return existing;
  const map = new Map<string, GemCatalogEntry>();
  for (const entry of Object.values(gems)) {
    if (entry.id) {
      map.set(entry.id.toLowerCase(), entry);
    }
  }
  byIdCache.set(gems, map);
  return map;
}

function buildNameCandidates(rawName: string): string[] {
  const trimmed = rawName.trim();
  if (!trimmed) return [];
  const candidates = [trimmed];
  const withoutSupport = trimmed.replace(/\s+Support$/i, '').trim();
  if (withoutSupport && withoutSupport !== trimmed) {
    candidates.push(withoutSupport);
  }
  const withoutGem = trimmed.replace(/\s+Gem$/i, '').trim();
  if (withoutGem && !candidates.includes(withoutGem)) {
    candidates.push(withoutGem);
  }
  // PoE 2 tiered supports in datc64 use Roman numerals (e.g. "Aftershock I")
  for (const base of [...candidates]) {
    if (!/\s+(I|II|III|IV|V)$/.test(base)) {
      candidates.push(`${base} I`);
    }
  }
  return candidates;
}

export function resolveGemCatalogEntry(
  name: string,
  skillId: string | undefined,
  catalog: GemCatalog | null | undefined
): GemCatalogEntry | null {
  if (!catalog?.gems) return null;
  for (const candidate of buildNameCandidates(name)) {
    const found = catalog.gems[candidate];
    if (found) return found;
  }
  if (skillId) {
    const byId = getByIdMap(catalog.gems).get(skillId.trim().toLowerCase());
    if (byId) return byId;
  }
  return null;
}

export function resolveGemIconUrl(
  gemName: string,
  itemsMap: ItemIconsMap | null | undefined
): string | null {
  if (!gemName || !itemsMap) return null;
  for (const candidate of buildNameCandidates(gemName)) {
    const url = resolveItemIconUrl(
      { name: candidate, baseType: candidate, rarity: 'Normal' },
      itemsMap
    );
    if (url) return url;
  }
  return null;
}

export function getGemAttributeTone(tags?: string[]): GemAttributeTone {
  if (!tags || tags.length === 0) return 'meta';
  const lower = tags.map((t) => t.toLowerCase());
  if (lower.some((t) => t === 'strength' || t === 'str')) return 'str';
  if (lower.some((t) => t === 'dexterity' || t === 'dex')) return 'dex';
  if (lower.some((t) => t === 'intelligence' || t === 'int')) return 'int';
  return 'meta';
}

export function formatGemTags(tags?: string[]): string[] {
  if (!tags) return [];
  const hidden = new Set(['grants_active_skill', 'support', 'strength', 'dexterity', 'intelligence']);
  return tags.filter((t) => !hidden.has(t.toLowerCase()));
}
