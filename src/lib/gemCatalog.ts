import { ItemIconsMap, resolveItemIconUrl } from './itemIcons';

export interface GemSupportMods {
  cannotCrit?: boolean;
  moreDamagePct?: number;
  moreAttackSpeedPct?: number;
  moreCastSpeedPct?: number;
  moreCritChancePct?: number;
  increasedCritChancePct?: number;
  moreCritDamagePct?: number;
  penetrationPct?: number;
}

export interface GemLevelEntry {
  min?: number;
  max?: number;
  dotPerSec?: number;
  damageEffectivenessPct?: number;
  attackSpeedPct?: number;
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
  damageEffectivenessPct?: number;
  attackSpeedPct?: number;
  skillModeHint?: 'spell' | 'attack' | 'dot' | 'minion' | 'utility';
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
  'brutality ii': { moreDamagePct: 30 },
  'pure brutality': { moreDamagePct: 35 },
  'concentrated effect': { moreDamagePct: 30 },
  'concentrated area': { moreDamagePct: 30 },
  heft: { moreDamagePct: 15 },
  'martial tempo': { moreAttackSpeedPct: 25 },
  'rapid attacks': { moreAttackSpeedPct: 20 },
  'rapid attacks ii': { moreAttackSpeedPct: 25 },
  'frantic rapid attacks': { moreAttackSpeedPct: 35, moreDamagePct: -15 },
  'arcane tempo': { moreCastSpeedPct: 25 },
  'rapid casting': { moreCastSpeedPct: 20 },
  'rapid casting ii': { moreCastSpeedPct: 25 },
  scattershot: { moreDamagePct: -20, moreAttackSpeedPct: -20 },
  multishot: { moreDamagePct: -20, moreAttackSpeedPct: -20 },
  'multishot ii': { moreDamagePct: -15, moreAttackSpeedPct: -15 },
  'primal armament': { moreDamagePct: 25 },
  'controlled destruction': { cannotCrit: true, moreDamagePct: 30 },
  'considered casting': { moreDamagePct: 35, moreCastSpeedPct: -15 },
  'elemental focus': { moreDamagePct: 25 },
  'close combat': { moreDamagePct: 20 },
  'close combat ii': { moreDamagePct: 25 },
  'melee physical damage': { moreDamagePct: 35 },
  'heavy swing': { moreDamagePct: 35, moreAttackSpeedPct: -10 },
  'heavy projectiles': { moreDamagePct: 25 },
  'heavy projectiles ii': { moreDamagePct: 30 },
  hourglass: { moreDamagePct: 40 },
  ambush: { moreCritChancePct: 100 },
  supercritical: { moreCritChancePct: -20, moreCritDamagePct: 50 },
  'pinpoint critical': { moreCritChancePct: 50 },
  'inevitable critical': { moreCritChancePct: 40 },
  'elemental penetration': { penetrationPct: 15 },
  'fire penetration': { penetrationPct: 20 },
  'fire penetration ii': { penetrationPct: 25 },
  'cold penetration': { penetrationPct: 20 },
  'lightning penetration': { penetrationPct: 20 },
  'spell echo': { moreCastSpeedPct: -30, moreDamagePct: 30 },
  'fist of war': { moreDamagePct: 35 },
  deliberation: { moreDamagePct: 25, moreCastSpeedPct: -10 },
  execute: { moreDamagePct: 25 },
  chain: { moreDamagePct: -30 },
  fork: { moreDamagePct: -20 },
  pierce: { moreDamagePct: -10 },
};

/**
 * Provides baseline support modifiers for common PoE 2 supports (including tiered I/II/III)
 * when `poe2-gems.json` lacks structured `supportMods`.
 */
export function resolveFallbackSupportMods(
  name: string,
  skillId?: string
): GemSupportMods | undefined {
  const exact = name
    .trim()
    .replace(/\s+Support$/i, '')
    .trim()
    .toLowerCase();
  if (exact && FALLBACK_SUPPORT_MODS[exact]) {
    return FALLBACK_SUPPORT_MODS[exact];
  }
  const normalized = exact.replace(/\s+(I|II|III|IV|V)$/i, '').trim();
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
