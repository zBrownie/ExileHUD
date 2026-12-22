import { ItemRarity } from '../types/poe';

export interface ItemIconsMap {
  baseUrl: string;
  count?: number;
  items: Record<string, string>;
}

export interface ItemIconLookupInput {
  name: string;
  baseType?: string;
  rarity?: ItemRarity | string;
}

const COMMON_BASE_PREFIXES = ['Superior ', 'Mirrored ', 'Synthesised ', 'Fractured '];

let cachedMap: ItemIconsMap | null = null;
let inflightPromise: Promise<ItemIconsMap | null> | null = null;
const sortedKeysCache = new WeakMap<Record<string, string>, string[]>();
const iconUrlCache = new WeakMap<Record<string, string>, Map<string, string | null>>();

function joinIconUrl(baseUrl: string, relPath: string): string {
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const normalizedRel = relPath.replace(/^\/+/, '');
  return `${normalizedBase}${normalizedRel}`;
}

function stripCommonPrefixes(value: string): string {
  let result = value.trim();
  for (const prefix of COMMON_BASE_PREFIXES) {
    if (result.startsWith(prefix)) {
      result = result.slice(prefix.length).trim();
    }
  }
  return result;
}

function getSortedKeys(items: Record<string, string>): string[] {
  const existing = sortedKeysCache.get(items);
  if (existing) return existing;
  const sorted = Object.keys(items).sort((a, b) => b.length - a.length);
  sortedKeysCache.set(items, sorted);
  return sorted;
}

function findMagicAffixedBaseMatch(
  candidate: string,
  items: Record<string, string>
): string | null {
  if (!candidate) return null;
  const keys = getSortedKeys(items);
  for (const key of keys) {
    if (key.length < 4) continue;
    const idx = candidate.indexOf(key);
    if (idx === -1) continue;
    const beforeOk = idx === 0 || candidate[idx - 1] === ' ';
    const afterIdx = idx + key.length;
    const afterOk = afterIdx === candidate.length || candidate[afterIdx] === ' ';
    if (beforeOk && afterOk) {
      return items[key];
    }
  }
  return null;
}

/**
 * Resolves the local WebP icon URL for a PoE 2 item using the extracted items-map.json.
 */
export function resolveItemIconUrl(
  item: ItemIconLookupInput | null | undefined,
  map: ItemIconsMap | null | undefined
): string | null {
  if (!item || !map || !map.items) return null;

  const { items, baseUrl } = map;
  const name = item.name?.trim() ?? '';
  const baseType = item.baseType?.trim() ?? '';
  const cacheKey = `${item.rarity ?? ''}|${baseType}|${name}`;

  let urlMap = iconUrlCache.get(items);
  if (urlMap && urlMap.has(cacheKey)) {
    return urlMap.get(cacheKey) ?? null;
  }

  let resolved: string | null = null;

  // 1. Unique items match by exact unique name first
  if (item.rarity === 'Unique' && name && items[name]) {
    resolved = joinIconUrl(baseUrl, items[name]);
  } else if (baseType && items[baseType]) {
    // 2. Exact baseType match (Rare, Magic, Normal, or Unique fallback)
    resolved = joinIconUrl(baseUrl, items[baseType]);
  } else if (name && items[name]) {
    // 3. Exact name match (when baseType is empty or identical)
    resolved = joinIconUrl(baseUrl, items[name]);
  } else {
    // 4. Strip quality/state prefixes like "Superior "
    const strippedBase = stripCommonPrefixes(baseType);
    const strippedName = stripCommonPrefixes(name);
    if (strippedBase && items[strippedBase]) {
      resolved = joinIconUrl(baseUrl, items[strippedBase]);
    } else if (strippedName && items[strippedName]) {
      resolved = joinIconUrl(baseUrl, items[strippedName]);
    } else if (item.rarity === 'Magic') {
      // 5. Magic items with affixes in a single-line header (e.g. "Healthy Felt Cap of the Lynx")
      const magicMatch =
        findMagicAffixedBaseMatch(strippedBase, items) ??
        findMagicAffixedBaseMatch(strippedName, items);
      if (magicMatch) {
        resolved = joinIconUrl(baseUrl, magicMatch);
      }
    }
  }

  if (!urlMap) {
    urlMap = new Map<string, string | null>();
    iconUrlCache.set(items, urlMap);
  }
  urlMap.set(cacheKey, resolved);
  return resolved;
}

export function getCachedItemIconsMap(): ItemIconsMap | null {
  return cachedMap;
}

export function loadItemIconsMap(): Promise<ItemIconsMap | null> {
  if (cachedMap) return Promise.resolve(cachedMap);
  if (inflightPromise) return inflightPromise;

  inflightPromise = fetch('/assets/items/items-map.json')
    .then((res) => (res.ok ? (res.json() as Promise<ItemIconsMap>) : null))
    .then((data) => {
      if (data && data.items) {
        cachedMap = data;
        return data;
      }
      return null;
    })
    .catch(() => null)
    .finally(() => {
      inflightPromise = null;
    });

  return inflightPromise;
}
