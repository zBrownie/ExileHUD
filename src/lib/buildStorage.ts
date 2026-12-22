import type { AttributeChoice } from './skillTree';
import type { CharacterBuild } from '../types/poe';

const ACTIVE_BUILD_STORAGE_KEY = 'exilehud_active_build';
const VALID_ATTRIBUTE_CHOICES = new Set<AttributeChoice>(['str', 'dex', 'int']);

/**
 * Converts an allocated node ID set into a sorted numeric array for CharacterBuild.passiveNodes.
 */
export function serializePassiveNodes(allocated: Iterable<string>): number[] {
  const ids: number[] = [];
  for (const raw of allocated) {
    const num = Number(raw);
    if (Number.isInteger(num) && num >= 0) {
      ids.push(num);
    }
  }
  return ids;
}

/**
 * Filters attributeChoices to only keep entries whose node IDs remain allocated and have valid values.
 */
export function pruneAttributeChoices(
  allocated: Set<string>,
  choices: Record<string, AttributeChoice>
): Record<string, AttributeChoice> {
  const pruned: Record<string, AttributeChoice> = {};
  for (const [nodeId, choice] of Object.entries(choices)) {
    if (allocated.has(nodeId) && VALID_ATTRIBUTE_CHOICES.has(choice)) {
      pruned[nodeId] = choice;
    }
  }
  return pruned;
}

function normalizeAttributeChoices(raw: unknown): Record<string, AttributeChoice> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const result: Record<string, AttributeChoice> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof value === 'string' && VALID_ATTRIBUTE_CHOICES.has(value as AttributeChoice)) {
      result[key] = value as AttributeChoice;
    }
  }
  return result;
}

function isValidBuildShape(value: unknown): value is CharacterBuild {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const obj = value as Record<string, unknown>;
  return (
    typeof obj.name === 'string' &&
    typeof obj.className === 'string' &&
    typeof obj.ascendancy === 'string' &&
    typeof obj.level === 'number' &&
    obj.equipment !== null &&
    typeof obj.equipment === 'object' &&
    !Array.isArray(obj.equipment)
  );
}

/**
 * Loads the persisted active CharacterBuild from localStorage, or null if absent/invalid.
 */
export function loadSavedBuild(): CharacterBuild | null {
  try {
    const raw = localStorage.getItem(ACTIVE_BUILD_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isValidBuildShape(parsed)) return null;

    const passiveNodes = Array.isArray(parsed.passiveNodes)
      ? parsed.passiveNodes.filter((n): n is number => typeof n === 'number' && Number.isInteger(n))
      : undefined;
    const attributeChoices = normalizeAttributeChoices(parsed.attributeChoices);

    return {
      ...parsed,
      passiveNodes,
      attributeChoices,
    };
  } catch {
    return null;
  }
}

/**
 * Persists the active CharacterBuild to localStorage.
 */
export function saveBuild(build: CharacterBuild): void {
  try {
    localStorage.setItem(ACTIVE_BUILD_STORAGE_KEY, JSON.stringify(build));
  } catch {
    // Ignore storage quota errors
  }
}
