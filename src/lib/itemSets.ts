import {
  AggregatedStats,
  CharacterBuild,
  EQUIP_SLOTS,
  EquipSlot,
  ParsedItem,
  SavedItemSet,
} from '../types/poe';

const SAVED_SETS_STORAGE_KEY = 'exilehud_saved_item_sets';

export function loadSavedItemSets(): SavedItemSet[] {
  try {
    const raw = localStorage.getItem(SAVED_SETS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as SavedItemSet[])
      .filter(
        (s) =>
          s &&
          typeof s.id === 'string' &&
          typeof s.name === 'string' &&
          typeof s.savedAt === 'number' &&
          s.items &&
          typeof s.items === 'object'
      )
      .sort((a, b) => b.savedAt - a.savedAt);
  } catch {
    return [];
  }
}

function persistSavedItemSets(sets: SavedItemSet[]) {
  try {
    localStorage.setItem(SAVED_SETS_STORAGE_KEY, JSON.stringify(sets));
  } catch {
    // Ignore storage quota errors
  }
}

export function buildEffectiveEquipmentSnapshot(
  baseEquipment: Partial<Record<EquipSlot, ParsedItem>>,
  overrides: Partial<Record<EquipSlot, ParsedItem>>
): Partial<Record<EquipSlot, ParsedItem>> {
  const snapshot: Partial<Record<EquipSlot, ParsedItem>> = {};
  for (const slot of EQUIP_SLOTS) {
    const item = overrides[slot] ?? baseEquipment[slot];
    if (item) {
      snapshot[slot] = item;
    }
  }
  return snapshot;
}

export function saveItemSet(params: {
  name: string;
  buildName: string;
  build?: Pick<
    CharacterBuild,
    'className' | 'ascendancy' | 'level' | 'passiveNodes' | 'attributeChoices'
  >;
  baseEquipment: Partial<Record<EquipSlot, ParsedItem>>;
  overrides: Partial<Record<EquipSlot, ParsedItem>>;
  statsSnapshot: AggregatedStats;
  locale?: string;
}): SavedItemSet {
  const cleanName =
    params.name.trim() || `Set ${new Date().toLocaleString(params.locale || 'pt-BR')}`;
  const items = buildEffectiveEquipmentSnapshot(params.baseEquipment, params.overrides);
  const id =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const entry: SavedItemSet = {
    id,
    name: cleanName,
    savedAt: Date.now(),
    buildName: params.buildName,
    ...(params.build
      ? {
          className: params.build.className,
          ascendancy: params.build.ascendancy,
          level: params.build.level,
          passiveNodes: params.build.passiveNodes ? [...params.build.passiveNodes] : undefined,
          attributeChoices: params.build.attributeChoices
            ? { ...params.build.attributeChoices }
            : undefined,
        }
      : {}),
    items,
    statsSnapshot: params.statsSnapshot,
  };

  const existing = loadSavedItemSets();
  const next = [entry, ...existing].sort((a, b) => b.savedAt - a.savedAt);
  persistSavedItemSets(next);
  return entry;
}

export function deleteSavedItemSet(id: string): SavedItemSet[] {
  const next = loadSavedItemSets().filter((s) => s.id !== id);
  persistSavedItemSets(next);
  return next;
}
