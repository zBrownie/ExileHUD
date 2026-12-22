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
  isDotOnly?: boolean;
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

const DOT_ONLY_SKILLS = new Set(['flame wall', 'flamewall', 'contagion']);

export function isDotOnlySkill(
  name: string,
  skillId?: string,
  entry?: GemCatalogEntry | null
): boolean {
  if (entry?.isDotOnly) return true;
  const n = name.trim().toLowerCase();
  if (DOT_ONLY_SKILLS.has(n)) return true;
  if (skillId && DOT_ONLY_SKILLS.has(skillId.trim().toLowerCase())) return true;
  return false;
}

const FALLBACK_SUPPORT_MODS: Record<string, GemSupportMods> = {
  brutality: { moreDamagePct: 25 },
  'concentrated effect': { moreDamagePct: 30 },
  heft: { moreDamagePct: 15 },
  'martial tempo': { moreAttackSpeedPct: 25 },
  'arcane tempo': { moreCastSpeedPct: 25 },
  scattershot: { moreDamagePct: -20, moreAttackSpeedPct: -20 },
  'primal armament': { moreDamagePct: 25 },
  'controlled destruction': { cannotCrit: true, moreDamagePct: 30 },
  'elemental focus': { moreDamagePct: 25 },
  'close combat': { moreDamagePct: 20 },
  'melee physical damage': { moreDamagePct: 35 },
  hourglass: { moreDamagePct: 40 },
  ambush: { moreCritChancePct: 100 },
  supercritical: { moreDamagePct: -20 },
  'pinpoint critical': { moreCritChancePct: 50 },
  chain: { moreDamagePct: -30 },
  fork: { moreDamagePct: -20 },
};

/**
 * Provides baseline support modifiers for common PoE 2 supports (including tiered I/II/III)
 * when `poe2-gems.json` lacks structured `supportMods`.
 */
export function resolveFallbackSupportMods(
  name: string,
  skillId?: string
): GemSupportMods | undefined {
  const normalized = name
    .trim()
    .replace(/\s+(I|II|III|IV|V)$/i, '')
    .replace(/\s+Support$/i, '')
    .trim()
    .toLowerCase();
  if (normalized && FALLBACK_SUPPORT_MODS[normalized]) {
    return FALLBACK_SUPPORT_MODS[normalized];
  }
  if (skillId) {
    const idNorm = skillId
      .trim()
      .replace(/Support$/i, '')
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .toLowerCase();
    if (FALLBACK_SUPPORT_MODS[idNorm]) {
      return FALLBACK_SUPPORT_MODS[idNorm];
    }
  }
  return undefined;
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
