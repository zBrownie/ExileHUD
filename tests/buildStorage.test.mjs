import test from 'node:test';
import assert from 'node:assert/strict';
import {
  loadSavedBuild,
  pruneAttributeChoices,
  saveBuild,
  serializePassiveNodes,
} from '../.test-dist/lib/buildStorage.js';

import { createEmptyBuild } from '../.test-dist/lib/sampleData.js';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
    clear: () => store.clear(),
  };
}

test('serializePassiveNodes converts valid node IDs to integers', () => {
  const allocated = new Set(['10', '25', 'invalid', '-3', '42']);
  assert.deepEqual(serializePassiveNodes(allocated), [10, 25, 42]);
});

test('pruneAttributeChoices keeps only allocated nodes with valid attribute values', () => {
  const allocated = new Set(['10', '20']);
  const choices = {
    '10': 'str',
    '20': 'int',
    '30': 'dex',
  };
  assert.deepEqual(pruneAttributeChoices(allocated, choices), {
    '10': 'str',
    '20': 'int',
  });
});

test('saveBuild and loadSavedBuild round-trip skill tree nodes and attributeChoices', () => {
  globalThis.localStorage = createMemoryStorage();

  const build = {
    name: 'TestWitch',
    className: 'Witch',
    ascendancy: 'Infernalist',
    level: 85,
    source: 'sample',
    baseLife: 1000,
    baseMana: 500,
    baseSpirit: 100,
    passiveNodeCount: 3,
    passiveNodes: [101, 102, 103],
    attributeChoices: { '102': 'int', '103': 'dex' },
    equipment: {},
  };

  saveBuild(build);
  const loaded = loadSavedBuild();
  assert.ok(loaded);
  assert.equal(loaded.name, 'TestWitch');
  assert.equal(loaded.ascendancy, 'Infernalist');
  assert.equal(loaded.passiveNodeCount, 3);
  assert.deepEqual(loaded.passiveNodes, [101, 102, 103]);
  assert.deepEqual(loaded.attributeChoices, { '102': 'int', '103': 'dex' });
});

test('loadSavedBuild returns null on malformed JSON or invalid shape', () => {
  const storage = createMemoryStorage();
  globalThis.localStorage = storage;

  storage.setItem('exilehud_active_build', '{bad json');
  assert.equal(loadSavedBuild(), null);

  storage.setItem('exilehud_active_build', JSON.stringify({ foo: 'bar' }));
  assert.equal(loadSavedBuild(), null);
});

test('useBuildStore updates level, skill tree, overrides, and saves/applies full sets', async () => {
  const storage = createMemoryStorage();
  globalThis.localStorage = storage;

  const { useBuildStore } = await import('../.test-dist/stores/useBuildStore.js');
  const { calculateBuildStats } = await import('../.test-dist/lib/statCalculator.js');

  assert.deepEqual(useBuildStore.getState().build.equipment, {});

  const store = useBuildStore.getState();
  store.loadImportedBuild({
    ...store.build,
    baseLife: 0,
    baseMana: 0,
    level: 50,
  });
  store.updateCharacterInfo({
    name: 'ZustandWitch',
    className: 'Witch',
    ascendancy: 'Infernalist',
    level: 50,
  });

  store.updateSkillTree({
    className: 'Witch',
    ascendancy: 'Infernalist',
    passiveNodes: [101, 102],
    passiveNodeCount: 2,
    attributeChoices: { '102': 'int' },
  });

  let current = useBuildStore.getState().build;
  assert.equal(current.name, 'ZustandWitch');
  assert.equal(current.level, 50);
  assert.deepEqual(current.passiveNodes, [101, 102]);
  assert.deepEqual(current.attributeChoices, { '102': 'int' });

  const statsBeforeLevelUp = calculateBuildStats(current);
  store.updateCharacterInfo({
    name: 'ZustandWitch',
    className: 'Witch',
    ascendancy: 'Infernalist',
    level: 80,
  });
  current = useBuildStore.getState().build;
  const statsAfterLevelUp = calculateBuildStats(current);
  assert.ok(statsAfterLevelUp.life > statsBeforeLevelUp.life);

  const saved = useBuildStore.getState().saveCurrentSet('FullSnapshot', statsAfterLevelUp);
  assert.equal(saved.level, 80);
  assert.deepEqual(saved.passiveNodes, [101, 102]);
  assert.deepEqual(saved.attributeChoices, { '102': 'int' });

  store.updateCharacterInfo({
    name: 'Changed',
    className: 'Warrior',
    ascendancy: 'Titan',
    level: 10,
  });
  store.applySavedSetAsBase(saved);

  const restored = useBuildStore.getState().build;
  assert.equal(restored.level, 80);
  assert.equal(restored.className, 'Witch');
  assert.equal(restored.ascendancy, 'Infernalist');
  assert.deepEqual(restored.passiveNodes, [101, 102]);
  assert.deepEqual(restored.attributeChoices, { '102': 'int' });

  // Apply single override and all overrides to base build
  store.setTestOverride('Helmet', {
    id: 'test-helm',
    name: 'Iron Crown',
    baseType: 'Iron Crown',
    rarity: 'Rare',
    slot: 'Helmet',
    mods: [],
  });
  store.setTestOverride('Boots', {
    id: 'test-boots',
    name: 'Swift Greaves',
    baseType: 'Iron Greaves',
    rarity: 'Rare',
    slot: 'Boots',
    mods: [],
  });

  store.applyTestSlotToBase('Helmet');
  assert.equal(useBuildStore.getState().build.equipment.Helmet?.name, 'Iron Crown');
  assert.equal(useBuildStore.getState().testOverrides.Helmet, undefined);
  assert.equal(useBuildStore.getState().testOverrides.Boots?.name, 'Swift Greaves');

  const appliedCount = store.applyAllTestOverridesToBase();
  assert.equal(appliedCount, 1);
  assert.equal(useBuildStore.getState().build.equipment.Boots?.name, 'Swift Greaves');
  assert.deepEqual(useBuildStore.getState().testOverrides, {});

  // unequipSlot removes test override first, then removes equipped item
  store.setTestOverride('Boots', {
    id: 'test-boots-2',
    name: 'Shadow Greaves',
    baseType: 'Iron Greaves',
    rarity: 'Rare',
    slot: 'Boots',
    mods: [],
  });
  store.unequipSlot('Boots');
  assert.equal(useBuildStore.getState().testOverrides.Boots, undefined);
  assert.equal(useBuildStore.getState().build.equipment.Boots?.name, 'Swift Greaves');

  store.unequipSlot('Boots');
  assert.equal(useBuildStore.getState().build.equipment.Boots, undefined);
});

test('createEmptyBuild returns a build with no equipped items', () => {
  const empty = createEmptyBuild();
  assert.deepEqual(empty.equipment, {});
  assert.equal(empty.level, 1);
});
