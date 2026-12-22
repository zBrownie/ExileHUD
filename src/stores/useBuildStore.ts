import { useMemo } from 'react';
import { create } from 'zustand';
import { loadSavedBuild, saveBuild } from '../lib/buildStorage';
import { deleteSavedItemSet, loadSavedItemSets, saveItemSet } from '../lib/itemSets';
import { createEmptyBuild } from '../lib/sampleData';
import {
  AttributeChoice,
  SkillTreeData,
  getCachedSkillTreeData,
  loadSkillTreeData,
} from '../lib/skillTree';
import { calculateBuildStats, computeStatDeltas } from '../lib/statCalculator';
import {
  AggregatedStats,
  BuildConfig,
  CharacterBuild,
  EquipSlot,
  ItemMod,
  ParsedItem,
  SavedItemSet,
  SkillGroup,
  SkillSummary,
  StatDelta,
} from '../types/poe';

export interface SkillTreeUpdate {
  className: string;
  ascendancy: string;
  passiveNodes: number[];
  passiveNodeCount: number;
  attributeChoices: Record<string, AttributeChoice>;
}

export interface CharacterInfoUpdate {
  name: string;
  className: string;
  ascendancy: string;
  level: number;
}

interface BuildStoreState {
  build: CharacterBuild;
  testOverrides: Partial<Record<EquipSlot, ParsedItem>>;
  selectedSlot: EquipSlot;
  skillTreeData: SkillTreeData | null;
  savedSets: SavedItemSet[];

  setBuild: (updater: CharacterBuild | ((prev: CharacterBuild) => CharacterBuild)) => void;
  loadImportedBuild: (loaded: CharacterBuild) => void;
  setSelectedSlot: (slot: EquipSlot) => void;
  setSkillTreeData: (data: SkillTreeData | null) => void;
  ensureSkillTreeLoaded: () => Promise<void>;

  updateCharacterInfo: (info: CharacterInfoUpdate) => void;
  updateSkillTree: (update: SkillTreeUpdate) => void;
  updateBuildConfig: (patch: Partial<BuildConfig>) => void;

  addSkillGroup: (activeGemName: string, slot?: string) => void;
  removeSkillGroup: (groupId: string) => void;
  toggleSkillGroupEnabled: (groupId: string) => void;
  setMainSkillGroup: (groupId: string) => void;
  addSupportGem: (groupId: string, supportGemName: string) => void;
  removeSupportGem: (groupId: string, supportIdx: number) => void;
  updateGemLevelQuality: (
    groupId: string,
    target: 'active' | number,
    level: number,
    quality: number
  ) => void;

  setTestOverride: (slot: EquipSlot, item: ParsedItem) => void;
  setTestOverrides: (overrides: Partial<Record<EquipSlot, ParsedItem>>) => void;
  resetTestSlot: (slot: EquipSlot) => void;
  unequipSlot: (slot: EquipSlot) => void;
  clearTestOverrides: () => void;
  applyTestSlotToBase: (slot: EquipSlot) => void;
  applyAllTestOverridesToBase: () => number;
  addModToCandidate: (slot: EquipSlot, rawText: string) => boolean;
  removeModFromCandidate: (slot: EquipSlot, index: number) => void;

  saveCurrentSet: (name: string, statsSnapshot: AggregatedStats, locale?: string) => SavedItemSet;
  deleteSavedSet: (id: string) => void;
  applySavedSetAsBase: (set: SavedItemSet) => void;
  loadSavedSetToCompare: (set: SavedItemSet) => void;
}

let skillTreeLoadPromise: Promise<void> | null = null;

export const useBuildStore = create<BuildStoreState>((set, get) => ({
  build: loadSavedBuild() ?? createEmptyBuild(),
  testOverrides: {},
  selectedSlot: 'Weapon 1',
  skillTreeData: getCachedSkillTreeData(),
  savedSets: loadSavedItemSets(),

  setBuild: (updater) => {
    set((state) => {
      const nextBuild = typeof updater === 'function' ? updater(state.build) : updater;
      saveBuild(nextBuild);
      return { build: nextBuild };
    });
  },

  loadImportedBuild: (loaded) => {
    saveBuild(loaded);
    set({
      build: loaded,
      testOverrides: {},
    });
  },

  setSelectedSlot: (slot) => set({ selectedSlot: slot }),

  setSkillTreeData: (data) => set({ skillTreeData: data }),

  ensureSkillTreeLoaded: async () => {
    if (get().skillTreeData) return;
    if (!skillTreeLoadPromise) {
      skillTreeLoadPromise = loadSkillTreeData()
        .then((data) => {
          set({ skillTreeData: data });
        })
        .catch(() => {
          // Skill tree JSON is optional for item-only calculations
        })
        .finally(() => {
          skillTreeLoadPromise = null;
        });
    }
    await skillTreeLoadPromise;
  },

  updateCharacterInfo: (info) => {
    get().setBuild((prev) => ({
      ...prev,
      name: info.name.trim() || prev.name,
      className: info.className,
      ascendancy: info.ascendancy,
      level: Math.max(1, Math.min(100, Math.round(info.level) || 1)),
    }));
  },

  updateSkillTree: (update) => {
    get().setBuild((prev) => ({
      ...prev,
      ...update,
    }));
  },

  updateBuildConfig: (patch) => {
    get().setBuild((prev) => ({
      ...prev,
      config: {
        ...(prev.config ?? {}),
        ...patch,
      },
    }));
  },

  setTestOverride: (slot, item) => {
    set((state) => ({
      selectedSlot: slot,
      testOverrides: {
        ...state.testOverrides,
        [slot]: { ...item, slot },
      },
    }));
  },

  setTestOverrides: (overrides) => set({ testOverrides: overrides }),

  resetTestSlot: (slot) => {
    set((state) => {
      if (!state.testOverrides[slot]) return state;
      const next = { ...state.testOverrides };
      delete next[slot];
      return { testOverrides: next };
    });
  },

  unequipSlot: (slot) => {
    const state = get();
    if (state.testOverrides[slot]) {
      get().resetTestSlot(slot);
      return;
    }
    if (!state.build.equipment[slot]) return;
    get().setBuild((prev) => {
      const nextEquipment = { ...prev.equipment };
      delete nextEquipment[slot];
      return {
        ...prev,
        equipment: nextEquipment,
      };
    });
  },

  clearTestOverrides: () => set({ testOverrides: {} }),

  applyTestSlotToBase: (slot) => {
    const override = get().testOverrides[slot];
    if (!override) return;
    get().setBuild((prev) => ({
      ...prev,
      equipment: {
        ...prev.equipment,
        [slot]: { ...override, slot },
      },
    }));
    set((state) => {
      const next = { ...state.testOverrides };
      delete next[slot];
      return { testOverrides: next };
    });
  },

  applyAllTestOverridesToBase: () => {
    const overrides = get().testOverrides;
    const entries = Object.entries(overrides) as [EquipSlot, ParsedItem][];
    if (entries.length === 0) return 0;
    get().setBuild((prev) => {
      const nextEquipment = { ...prev.equipment };
      for (const [slot, item] of entries) {
        nextEquipment[slot] = { ...item, slot };
      }
      return {
        ...prev,
        equipment: nextEquipment,
      };
    });
    set({ testOverrides: {} });
    return entries.length;
  },

  addModToCandidate: (slot, rawText) => {
    const text = rawText.trim();
    if (!text) return false;
    const state = get();
    const activeItem = state.testOverrides[slot] ?? state.build.equipment[slot];
    if (!activeItem) return false;

    const mod: ItemMod = { text, type: 'explicit' };
    set({
      testOverrides: {
        ...state.testOverrides,
        [slot]: {
          ...activeItem,
          mods: [...activeItem.mods, mod],
        },
      },
    });
    return true;
  },

  removeModFromCandidate: (slot, index) => {
    const state = get();
    const activeItem = state.testOverrides[slot] ?? state.build.equipment[slot];
    if (!activeItem) return;

    set({
      testOverrides: {
        ...state.testOverrides,
        [slot]: {
          ...activeItem,
          mods: activeItem.mods.filter((_, idx) => idx !== index),
        },
      },
    });
  },

  saveCurrentSet: (name, statsSnapshot, locale) => {
    const { build, testOverrides } = get();
    const saved = saveItemSet({
      name,
      buildName: build.name,
      build,
      baseEquipment: build.equipment,
      overrides: testOverrides,
      statsSnapshot,
      locale,
    });
    set({ savedSets: loadSavedItemSets() });
    return saved;
  },

  deleteSavedSet: (id) => {
    const updated = deleteSavedItemSet(id);
    set({ savedSets: updated });
  },

  applySavedSetAsBase: (savedSet) => {
    get().setBuild((prev) => ({
      ...prev,
      className: savedSet.className ?? prev.className,
      ascendancy: savedSet.ascendancy ?? prev.ascendancy,
      level: savedSet.level ?? prev.level,
      passiveNodes: savedSet.passiveNodes ? [...savedSet.passiveNodes] : prev.passiveNodes,
      passiveNodeCount: savedSet.passiveNodes
        ? savedSet.passiveNodes.length
        : prev.passiveNodeCount,
      attributeChoices: savedSet.attributeChoices
        ? { ...savedSet.attributeChoices }
        : prev.attributeChoices,
      equipment: { ...savedSet.items },
    }));
    set({ testOverrides: {} });
  },

  loadSavedSetToCompare: (savedSet) => {
    set({ testOverrides: { ...savedSet.items } });
  },

  addSkillGroup: (activeGemName, slot) => {
    const trimmed = activeGemName.trim();
    if (!trimmed) return;
    get().setBuild((prev) => {
      const existing = normalizeExistingSkills(prev);
      const nextGroup: SkillGroup = {
        id: `skill-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        slotIndex: existing.length + 1,
        slot: slot?.trim() || undefined,
        isMainSkill: existing.length === 0,
        enabled: true,
        activeGem: {
          name: trimmed,
          isSupport: false,
          level: Math.max(1, Math.min(20, Math.ceil((prev.level || 1) / 4))),
          quality: 0,
          enabled: true,
          socketIndex: 0,
        },
        supports: [],
      };
      const skills = reindexSkills([...existing, nextGroup]);
      return { ...prev, skills, mainSkill: deriveMainSkillSummary(skills) };
    });
  },

  removeSkillGroup: (groupId) => {
    get().setBuild((prev) => {
      const existing = normalizeExistingSkills(prev);
      const filtered = existing.filter((g) => g.id !== groupId);
      if (filtered.length > 0 && !filtered.some((g) => g.isMainSkill)) {
        filtered[0] = { ...filtered[0], isMainSkill: true };
      }
      const skills = reindexSkills(filtered);
      return { ...prev, skills, mainSkill: deriveMainSkillSummary(skills) };
    });
  },

  toggleSkillGroupEnabled: (groupId) => {
    get().setBuild((prev) => {
      const existing = normalizeExistingSkills(prev);
      const skills = existing.map((g) =>
        g.id === groupId ? { ...g, enabled: !g.enabled } : g
      );
      return { ...prev, skills, mainSkill: deriveMainSkillSummary(skills) };
    });
  },

  setMainSkillGroup: (groupId) => {
    get().setBuild((prev) => {
      const existing = normalizeExistingSkills(prev);
      const skills = existing.map((g) => ({ ...g, isMainSkill: g.id === groupId }));
      return { ...prev, skills, mainSkill: deriveMainSkillSummary(skills) };
    });
  },

  addSupportGem: (groupId, supportGemName) => {
    const trimmed = supportGemName.trim();
    if (!trimmed) return;
    get().setBuild((prev) => {
      const existing = normalizeExistingSkills(prev);
      const skills = existing.map((g) => {
        if (g.id !== groupId) return g;
        const nextSupports = [
          ...g.supports,
          {
            name: trimmed,
            isSupport: true,
            level: g.activeGem?.level ?? Math.max(1, Math.min(20, Math.ceil((prev.level || 1) / 4))),
            quality: 0,
            enabled: true,
            socketIndex: g.supports.length,
          },
        ];
        return { ...g, supports: nextSupports };
      });
      return { ...prev, skills, mainSkill: deriveMainSkillSummary(skills) };
    });
  },

  removeSupportGem: (groupId, supportIdx) => {
    get().setBuild((prev) => {
      const existing = normalizeExistingSkills(prev);
      const skills = existing.map((g) => {
        if (g.id !== groupId) return g;
        const nextSupports = g.supports
          .filter((_, idx) => idx !== supportIdx)
          .map((s, idx) => ({ ...s, socketIndex: idx }));
        return { ...g, supports: nextSupports };
      });
      return { ...prev, skills, mainSkill: deriveMainSkillSummary(skills) };
    });
  },

  updateGemLevelQuality: (groupId, target, level, quality) => {
    const safeLevel = Math.max(1, Math.min(30, Math.round(level) || 1));
    const safeQuality = Math.max(0, Math.min(30, Math.round(quality) || 0));
    get().setBuild((prev) => {
      const existing = normalizeExistingSkills(prev);
      const skills = existing.map((g) => {
        if (g.id !== groupId) return g;
        if (target === 'active' && g.activeGem) {
          return {
            ...g,
            activeGem: { ...g.activeGem, level: safeLevel, quality: safeQuality },
          };
        }
        if (typeof target === 'number') {
          return {
            ...g,
            supports: g.supports.map((s, idx) =>
              idx === target ? { ...s, level: safeLevel, quality: safeQuality } : s
            ),
          };
        }
        return g;
      });
      return { ...prev, skills, mainSkill: deriveMainSkillSummary(skills) };
    });
  },
}));

function normalizeExistingSkills(build: CharacterBuild): SkillGroup[] {
  if (build.skills && build.skills.length > 0) return build.skills;
  if (build.mainSkill) {
    return [
      {
        id: 'legacy-main-skill',
        slotIndex: 1,
        isMainSkill: true,
        enabled: true,
        activeGem: {
          name: build.mainSkill.mainSkill,
          isSupport: false,
          enabled: true,
          socketIndex: 0,
        },
        supports: build.mainSkill.supports.map((name, idx) => ({
          name,
          isSupport: true,
          enabled: true,
          socketIndex: idx,
        })),
      },
    ];
  }
  return [];
}

function reindexSkills(skills: SkillGroup[]): SkillGroup[] {
  return skills.map((g, idx) => ({ ...g, slotIndex: idx + 1 }));
}

function deriveMainSkillSummary(skills: SkillGroup[]): SkillSummary | undefined {
  const main =
    skills.find((g) => g.isMainSkill && g.enabled) ??
    skills.find((g) => g.isMainSkill) ??
    skills.find((g) => g.enabled) ??
    skills[0];
  if (!main?.activeGem) return undefined;
  const enabledSupports = main.supports.filter((s) => s.enabled).map((s) => s.name);
  return {
    mainSkill: main.activeGem.name,
    supportCount: enabledSupports.length,
    supports: enabledSupports,
  };
}

export interface BuildStatsSummary {
  baseStats: AggregatedStats;
  previewStats: AggregatedStats;
  deltas: StatDelta[];
  deltaByKey: Map<string, number>;
}

/**
 * Derives up-to-date base stats, preview stats, and deltas from the global build store.
 * Automatically updates whenever level, passive nodes, attribute choices, equipment, or overrides change.
 */
export function useBuildStats(): BuildStatsSummary {
  const build = useBuildStore((s) => s.build);
  const testOverrides = useBuildStore((s) => s.testOverrides);
  const skillTreeData = useBuildStore((s) => s.skillTreeData);

  const baseStats = useMemo(
    () => calculateBuildStats(build, undefined, skillTreeData),
    [build, skillTreeData]
  );

  const previewStats = useMemo(
    () => calculateBuildStats(build, testOverrides, skillTreeData),
    [build, testOverrides, skillTreeData]
  );

  const deltas = useMemo(
    () => computeStatDeltas(baseStats, previewStats),
    [baseStats, previewStats]
  );

  const deltaByKey = useMemo(() => {
    const map = new Map<string, number>();
    deltas.forEach((d) => map.set(d.key, d.diff));
    return map;
  }, [deltas]);

  return { baseStats, previewStats, deltas, deltaByKey };
}
