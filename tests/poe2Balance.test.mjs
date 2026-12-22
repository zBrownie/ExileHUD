import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { calculateBuildStats } = require('../.test-dist/lib/statCalculator.js');
const { calculateSkillDamage } = require('../.test-dist/lib/skillDamageCalculator.js');
const { parsePoe2Item } = require('../.test-dist/lib/itemParser.js');
const { resolveClassAndAscendancy } = require('../.test-dist/types/poe.js');

const skillTree = JSON.parse(fs.readFileSync('public/data/poe2-skilltree.json', 'utf8'));
const gemCatalog = JSON.parse(fs.readFileSync('public/data/poe2-gems.json', 'utf8'));

const CLASS_BASE_EXPECTATIONS = [
  { className: 'Warrior', asc: 'Titan', str: 15, dex: 7, int: 7 },
  { className: 'Sorceress', asc: 'Disciple of Varashta', str: 7, dex: 7, int: 15 },
  { className: 'Witch', asc: 'Abyssal Lich', str: 7, dex: 7, int: 15 },
  { className: 'Ranger', asc: 'Deadeye', str: 7, dex: 15, int: 7 },
  { className: 'Huntress', asc: 'Amazon', str: 7, dex: 15, int: 7 },
  { className: 'Mercenary', asc: 'Tactician', str: 11, dex: 11, int: 7 },
  { className: 'Monk', asc: 'Invoker', str: 7, dex: 11, int: 11 },
  { className: 'Druid', asc: 'Oracle', str: 11, dex: 7, int: 11 },
];

test('All 8 active PoE 2 classes compute accurate base attributes, life, mana, and accuracy', () => {
  const level = 50;
  for (const entry of CLASS_BASE_EXPECTATIONS) {
    assert.deepEqual(resolveClassAndAscendancy(entry.asc), {
      className: entry.className,
      ascendancy: entry.asc,
    });

    const stats = calculateBuildStats(
      {
        name: `Test${entry.className}`,
        className: entry.className,
        ascendancy: entry.asc,
        level,
        source: 'sample',
        baseLife: 40 + (level - 1) * 12,
        baseMana: 34 + (level - 1) * 4,
        baseSpirit: 100,
        equipment: {},
      },
      undefined,
      skillTree
    );

    assert.equal(stats.strength, entry.str, `${entry.className} strength`);
    assert.equal(stats.dexterity, entry.dex, `${entry.className} dexterity`);
    assert.equal(stats.intelligence, entry.int, `${entry.className} intelligence`);
    assert.equal(stats.life, 40 + 49 * 12 + entry.str * 2, `${entry.className} life`);
    assert.equal(stats.mana, 34 + 49 * 4 + entry.int * 2, `${entry.className} mana`);
    assert.equal(stats.accuracy, level * 6 + entry.dex * 6, `${entry.className} accuracy`);
  }
});

test('Representative skills across all 8 PoE 2 classes compute expected modes and scaling', () => {
  const mace = parsePoe2Item(
    `Item Class: Two Hand Maces
Rarity: Rare
Crag Maul
Temple Maul
--------
Physical Damage: 100-100
Critical Hit Chance: 5.00%
Attacks per Second: 1.00
--------
Item Level: 70`,
    'Weapon 1'
  );
  const bow = parsePoe2Item(
    `Item Class: Bows
Rarity: Rare
Gale Bow
Shortbow
--------
Physical Damage: 80-120
Critical Hit Chance: 5.00%
Attacks per Second: 1.50
--------
Item Level: 70`,
    'Weapon 1'
  );
  const spear = parsePoe2Item(
    `Item Class: Spears
Rarity: Rare
Storm Spear
Winged Spear
--------
Physical Damage: 80-120
Critical Hit Chance: 6.00%
Attacks per Second: 1.40
--------
Item Level: 70`,
    'Weapon 1'
  );
  const crossbow = parsePoe2Item(
    `Item Class: Crossbows
Rarity: Rare
Siege Crossbow
Dyad Crossbow
--------
Physical Damage: 80-120
Critical Hit Chance: 6.00%
Attacks per Second: 1.50
--------
Item Level: 70`,
    'Weapon 1'
  );
  const quarterstaff = parsePoe2Item(
    `Item Class: Quarterstaves
Rarity: Rare
Tempest Staff
Crescent Quarterstaff
--------
Physical Damage: 80-120
Critical Hit Chance: 8.00%
Attacks per Second: 1.40
--------
Item Level: 70`,
    'Weapon 1'
  );

  const cases = [
    {
      className: 'Warrior',
      weapon: mace,
      skill: 'Rolling Slam',
      expectedMode: 'attack',
      expectedBaseHit: 140,
      expectedHps: 0.75,
    },
    {
      className: 'Sorceress',
      weapon: undefined,
      skill: 'Spark',
      expectedMode: 'spell',
      expectedCrit: 9,
    },
    {
      className: 'Witch',
      weapon: undefined,
      skill: 'Essence Drain',
      expectedMode: 'spell',
      expectedCrit: 7,
    },
    {
      className: 'Ranger',
      weapon: bow,
      skill: 'Lightning Arrow',
      expectedMode: 'attack',
      expectedBaseHit: 125,
      expectedHps: 1.5,
    },
    {
      className: 'Huntress',
      weapon: spear,
      skill: 'Lightning Spear',
      expectedMode: 'attack',
      expectedBaseHit: 135,
      expectedHps: 1.4,
    },
    {
      className: 'Mercenary',
      weapon: crossbow,
      skill: 'High Velocity Rounds',
      expectedMode: 'attack',
      expectedBaseHit: 190,
      expectedHps: 1.35,
    },
    {
      className: 'Monk',
      weapon: quarterstaff,
      skill: 'Tempest Flurry',
      expectedMode: 'attack',
      expectedBaseHit: 95,
      expectedHps: 1.75,
    },
    {
      className: 'Druid',
      weapon: mace,
      skill: 'Molten Crash',
      expectedMode: 'attack',
      expectedBaseHit: 185,
      expectedHps: 0.8,
    },
  ];

  for (const c of cases) {
    const build = {
      name: `Test${c.className}`,
      className: c.className,
      ascendancy: 'None',
      level: 70,
      source: 'sample',
      baseLife: 868,
      baseMana: 310,
      baseSpirit: 100,
      equipment: c.weapon ? { 'Weapon 1': c.weapon } : {},
    };
    const stats = calculateBuildStats(build, undefined, skillTree);
    const dmg = calculateSkillDamage(
      {
        id: `sg-${c.className}`,
        slotIndex: 1,
        isMainSkill: true,
        enabled: true,
        activeGem: { name: c.skill, level: 20, isSupport: false, enabled: true, socketIndex: 0 },
        supports: [],
      },
      build,
      stats,
      build.equipment,
      gemCatalog
    );
    assert.ok(dmg, `Expected damage for ${c.skill}`);
    assert.equal(dmg.mode, c.expectedMode, `${c.skill} mode`);
    assert.equal(dmg.hasBaseData, true, `${c.skill} hasBaseData`);
    if (c.expectedBaseHit !== undefined) {
      assert.equal(dmg.baseHit, c.expectedBaseHit, `${c.skill} baseHit`);
    }
    if (c.expectedHps !== undefined) {
      assert.equal(dmg.hitsPerSecond, c.expectedHps, `${c.skill} hitsPerSecond`);
    }
    if (c.expectedCrit !== undefined) {
      assert.equal(dmg.critChancePct, c.expectedCrit, `${c.skill} critChancePct`);
    }
  }
});
