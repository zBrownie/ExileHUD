import { readTimedCache, writeTimedCache } from './storage';

export interface Poe2TradeStat {
  id: string;
  text: string;
  category: string;
  stat_type: string;
}

export interface ModSearchResult {
  mod: Poe2TradeStat;
  preview: string;
  isComplete: boolean;
  calculated: boolean;
}

const STATS_CACHE_KEY = 'exilehud_poe2_trade_stats_v1';
const STATS_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

export const BUILTIN_POE2_MODS: Poe2TradeStat[] = [
  { id: 'builtin.life', text: '+# to Maximum Life', category: 'Explicit', stat_type: 'explicit' },
  { id: 'builtin.mana', text: '+# to Maximum Mana', category: 'Explicit', stat_type: 'explicit' },
  { id: 'builtin.es', text: '+# to Maximum Energy Shield', category: 'Explicit', stat_type: 'explicit' },
  { id: 'builtin.spirit', text: '+# to Spirit', category: 'Explicit', stat_type: 'explicit' },
  { id: 'builtin.fire_res', text: '+#% to Fire Resistance', category: 'Explicit', stat_type: 'explicit' },
  { id: 'builtin.cold_res', text: '+#% to Cold Resistance', category: 'Explicit', stat_type: 'explicit' },
  { id: 'builtin.light_res', text: '+#% to Lightning Resistance', category: 'Explicit', stat_type: 'explicit' },
  { id: 'builtin.chaos_res', text: '+#% to Chaos Resistance', category: 'Explicit', stat_type: 'explicit' },
  { id: 'builtin.all_res', text: '+#% to all Elemental Resistances', category: 'Explicit', stat_type: 'explicit' },
  { id: 'builtin.str', text: '+# to Strength', category: 'Explicit', stat_type: 'explicit' },
  { id: 'builtin.dex', text: '+# to Dexterity', category: 'Explicit', stat_type: 'explicit' },
  { id: 'builtin.int', text: '+# to Intelligence', category: 'Explicit', stat_type: 'explicit' },
  { id: 'builtin.all_attr', text: '+# to all Attributes', category: 'Explicit', stat_type: 'explicit' },
  { id: 'builtin.spell_dmg', text: '#% increased Spell Damage', category: 'Explicit', stat_type: 'explicit' },
  { id: 'builtin.elem_dmg', text: '#% increased Elemental Damage', category: 'Explicit', stat_type: 'explicit' },
  { id: 'builtin.phys_dmg', text: '#% increased Physical Damage', category: 'Explicit', stat_type: 'explicit' },
  { id: 'builtin.add_phys', text: 'Adds # to # Physical Damage', category: 'Explicit', stat_type: 'explicit' },
  { id: 'builtin.add_fire', text: 'Adds # to # Fire Damage', category: 'Explicit', stat_type: 'explicit' },
  { id: 'builtin.add_cold', text: 'Adds # to # Cold Damage', category: 'Explicit', stat_type: 'explicit' },
  { id: 'builtin.add_light', text: 'Adds # to # Lightning Damage', category: 'Explicit', stat_type: 'explicit' },
  { id: 'builtin.atk_spd', text: '#% increased Attack Speed', category: 'Explicit', stat_type: 'explicit' },
  { id: 'builtin.cast_spd', text: '#% increased Cast Speed', category: 'Explicit', stat_type: 'explicit' },
  { id: 'builtin.crit', text: '#% increased Critical Hit Chance', category: 'Explicit', stat_type: 'explicit' },
  { id: 'builtin.armour_flat', text: '+# to Armour', category: 'Explicit', stat_type: 'explicit' },
  { id: 'builtin.armour_pct', text: '#% increased Armour', category: 'Explicit', stat_type: 'explicit' },
  { id: 'builtin.evasion_flat', text: '+# to Evasion Rating', category: 'Explicit', stat_type: 'explicit' },
  { id: 'builtin.evasion_pct', text: '#% increased Evasion Rating', category: 'Explicit', stat_type: 'explicit' },
];

let memoryCache: Poe2TradeStat[] | null = null;
let inflightLoad: Promise<Poe2TradeStat[]> | null = null;

function mergeWithBuiltins(remote: Poe2TradeStat[]): Poe2TradeStat[] {
  const seen = new Set<string>();
  const merged: Poe2TradeStat[] = [];

  for (const item of remote) {
    const key = item.text.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    merged.push(item);
  }
  for (const builtin of BUILTIN_POE2_MODS) {
    const key = builtin.text.trim().toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(builtin);
    }
  }
  return merged;
}

function readCachedStats(): Poe2TradeStat[] | null {
  const entry = readTimedCache<Poe2TradeStat[]>(STATS_CACHE_KEY, STATS_CACHE_TTL_MS);
  return entry && Array.isArray(entry.data) && entry.data.length > 0 ? entry.data : null;
}

export function getInitialPoe2Mods(): Poe2TradeStat[] {
  if (memoryCache) return memoryCache;
  const cached = readCachedStats();
  if (cached) {
    memoryCache = mergeWithBuiltins(cached);
    return memoryCache;
  }
  return BUILTIN_POE2_MODS;
}

export async function loadPoe2TradeStats(): Promise<Poe2TradeStat[]> {
  if (memoryCache) return memoryCache;

  const cached = readCachedStats();
  if (cached) {
    memoryCache = mergeWithBuiltins(cached);
    return memoryCache;
  }

  if (inflightLoad) return inflightLoad;

  inflightLoad = (async () => {
    try {
      const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
      if (!isTauri) {
        return BUILTIN_POE2_MODS;
      }
      const { invoke } = await import('@tauri-apps/api/core');
      const remote = await invoke<Poe2TradeStat[]>('fetch_poe2_trade_stats');
      if (Array.isArray(remote) && remote.length > 0) {
        writeTimedCache(STATS_CACHE_KEY, remote);
        memoryCache = mergeWithBuiltins(remote);
        return memoryCache;
      }
    } catch {
      // Fall back to built-in mods when offline or outside Tauri
    } finally {
      inflightLoad = null;
    }
    return BUILTIN_POE2_MODS;
  })();

  return inflightLoad;
}

export function normalizeModToTemplate(modText: string): string {
  return modText
    .trim()
    .replace(/[+-]?\d+(?:\.\d+)?/g, (match) => {
      if (match.startsWith('+')) return '+#';
      if (match.startsWith('-')) return '-#';
      return '#';
    })
    .replace(/\s+/g, ' ');
}

export function extractQueryNumbers(query: string): string[] {
  const matches = query.match(/[+-]?\d+(?:\.\d+)?/g);
  return matches ? matches.map((m) => m.replace(/^\+/, '')) : [];
}

export function instantiateModTemplate(template: string, values: string[]): string {
  let idx = 0;
  return template.replace(/\+#|#/g, (token) => {
    if (idx >= values.length) return token;
    const rawVal = values[idx++];
    if (token === '+#') {
      return rawVal.startsWith('-') ? rawVal : `+${rawVal}`;
    }
    return rawVal;
  });
}

export function isModCalculated(template: string): boolean {
  const lower = template.toLowerCase();
  return (
    /to maximum life|to maximum mana|to maximum energy shield|to spirit/i.test(lower) ||
    /to (?:fire|cold|lightning|chaos|all elemental) resistances?/i.test(lower) ||
    /to (?:strength|dexterity|intelligence|all attributes)/i.test(lower) ||
    /increased (?:spell|elemental|physical) damage/i.test(lower) ||
    /increased (?:attack|cast) speed/i.test(lower) ||
    /increased critical hit chance/i.test(lower) ||
    /adds # to # (?:physical|fire|cold|lightning|chaos) damage/i.test(lower)
  );
}

export function searchPoe2Mods(
  mods: Poe2TradeStat[],
  query: string,
  limit = 16
): ModSearchResult[] {
  const trimmed = query.trim();
  const numbers = extractQueryNumbers(trimmed);
  const wordTokens = trimmed
    .replace(/[+-]?\d+(?:\.\d+)?%?/g, ' ')
    .replace(/#/g, ' ')
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  const scored: Array<{ result: ModSearchResult; score: number }> = [];

  for (const mod of mods) {
    const lower = mod.text.toLowerCase();
    if (wordTokens.length > 0 && !wordTokens.every((w) => lower.includes(w))) {
      continue;
    }

    const preview = instantiateModTemplate(mod.text, numbers);
    const isComplete = !preview.includes('#');
    const calculated = isModCalculated(mod.text);

    let score = 0;
    if (lower === trimmed.toLowerCase()) score += 100;
    if (wordTokens.length > 0 && lower.startsWith(wordTokens[0])) score += 20;
    if (calculated) score += 15;
    if (isComplete) score += 5;
    score -= mod.text.length * 0.05;

    scored.push({
      result: { mod, preview, isComplete, calculated },
      score,
    });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.result);
}

export function validateModAgainstCatalog(
  rawInput: string,
  mods: Poe2TradeStat[]
): { valid: true; text: string } | { valid: false } {
  const trimmed = rawInput.trim().replace(/\s+/g, ' ');
  if (!trimmed || trimmed.includes('#')) {
    return { valid: false };
  }

  const normalizedInput = normalizeModToTemplate(trimmed).toLowerCase();
  const strippedPlusInput = normalizedInput.replace(/\+#/g, '#');

  for (const mod of mods) {
    const tplLower = mod.text.toLowerCase();
    if (tplLower === normalizedInput || tplLower.replace(/\+#/g, '#') === strippedPlusInput) {
      return { valid: true, text: trimmed };
    }
  }

  return { valid: false };
}
