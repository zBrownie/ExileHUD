import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { DOMParser as LinkedomDOMParser } from 'linkedom';
import { deflate } from 'pako';

globalThis.DOMParser = class {
  parseFromString(str, type) {
    return new LinkedomDOMParser().parseFromString(str, type === 'application/xml' ? 'text/xml' : type);
  }
};

const require = createRequire(import.meta.url);
const { parsePoe2Item } = require('../.test-dist/lib/itemParser.js');
const { parsePob2Xml, parsePob2Code } = require('../.test-dist/lib/pobParser.js');
const {
  formatSkillStat,
  buildAdjacency,
  findShortestPath,
  pruneDisconnected,
  summarizeTreeStats,
  searchTreeNodes,
  resolveNodeForClass,
} = require('../.test-dist/lib/skillTree.js');
const {
  calculateBuildStats,
  computeStatDeltas,
  estimateEvadeChanceFrac,
  estimatePhysMitigationFrac,
} = require('../.test-dist/lib/statCalculator.js');
const { calculateSkillDamage } = require('../.test-dist/lib/skillDamageCalculator.js');
const { resolveFallbackSupportMods } = require('../.test-dist/lib/gemCatalog.js');
const { resolveItemIconUrl } = require('../.test-dist/lib/itemIcons.js');
const { calculateWeaponStats } = require('../.test-dist/lib/weaponUtils.js');
const {
  formatCurrencyMetadataName,
  isCurrencyMetadata,
  buildStaticIconLookup,
  resolveCurrencyItemInfo,
  computeMarketRatio,
} = require('../.test-dist/lib/currencyExchange.js');
const {
  buildEffectiveEquipmentSnapshot,
  saveItemSet,
  loadSavedItemSets,
  deleteSavedItemSet,
} = require('../.test-dist/lib/itemSets.js');

const SAMPLE_CROSSBOW = `Item Class: Crossbows
Rarity: Rare
Doom Volley
Dyad Crossbow
--------
Physical Damage: 50-100 (augmented)
Critical Hit Chance: 6.00%
Attacks per Second: 1.60
--------
Requirements:
Level: 65
--------
Item Level: 80
--------
+80 to Maximum Life
+35% to Fire Resistance
25% increased Attack Speed
`;

const SAMPLE_POB_XML = `<?xml version="1.0" encoding="UTF-8"?>
<PathOfBuilding>
  <Build level="82" className="Mercenary" ascendClassName="Witchhunter" characterName="BoltHunter" mainSocketGroup="1" />
  <Tree>
    <Spec nodes="101,102,103,104" />
  </Tree>
  <Skills>
    <SkillSet>
      <Skill>
        <Gem nameSpec="Galvanic Shards" enabled="true" />
        <Gem nameSpec="Martial Tempo" enabled="true" />
        <Gem nameSpec="Disabled Gem" enabled="false" />
      </Skill>
    </SkillSet>
  </Skills>
  <Items activeItemSet="1">
    <Item id="1">
Rarity: Rare
Doom Volley
Dyad Crossbow
--------
Physical Damage: 50-100
Attacks per Second: 1.60
--------
+80 to Maximum Life
    </Item>
    <ItemSet id="1">
      <Slot name="Weapon 1" itemId="1" />
    </ItemSet>
  </Items>
</PathOfBuilding>`;

test('parsePoe2Item parses weapon DPS, slot, and mods', () => {
  const item = parsePoe2Item(SAMPLE_CROSSBOW);
  assert.ok(item, 'Expected item to be parsed');
  assert.equal(item.name, 'Doom Volley');
  assert.equal(item.baseType, 'Dyad Crossbow');
  assert.equal(item.slot, 'Weapon 1');
  assert.equal(item.rarity, 'Rare');
  assert.equal(item.itemLevel, 80);
  assert.ok(item.weapon, 'Expected weapon stats');
  assert.equal(item.weapon.physDps, 120);
  assert.equal(item.weapon.totalDps, 120);
  assert.equal(item.mods.length, 3);
});

test('parsePoe2Item returns null for empty input', () => {
  assert.equal(parsePoe2Item('   \n  '), null);
});

test('calculateWeaponStats returns undefined when APS is zero', () => {
  assert.equal(
    calculateWeaponStats({
      physMin: 10,
      physMax: 20,
      elemMin: 0,
      elemMax: 0,
      attacksPerSecond: 0,
      critChance: 5,
    }),
    undefined
  );
});

test('parsePob2Xml and parsePob2Code parse build metadata, skills, and equipment', () => {
  const buildFromXml = parsePob2Xml(SAMPLE_POB_XML);
  assert.equal(buildFromXml.name, 'BoltHunter');
  assert.equal(buildFromXml.level, 82);
  assert.equal(buildFromXml.className, 'Mercenary');
  assert.equal(buildFromXml.ascendancy, 'Witchhunter');
  assert.equal(buildFromXml.passiveNodeCount, 4);
  assert.deepEqual(buildFromXml.passiveNodes, [101, 102, 103, 104]);
  assert.equal(buildFromXml.mainSkill?.mainSkill, 'Galvanic Shards');
  assert.equal(buildFromXml.mainSkill?.supportCount, 1);
  assert.equal(buildFromXml.equipment['Weapon 1']?.name, 'Doom Volley');

  const compressed = deflate(new TextEncoder().encode(SAMPLE_POB_XML));
  const code = Buffer.from(compressed)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

  const buildFromCode = parsePob2Code(code);
  assert.equal(buildFromCode.name, 'BoltHunter');
  assert.equal(buildFromCode.equipment['Weapon 1']?.weapon?.physDps, 120);
});

test('calculateBuildStats and computeStatDeltas reflect item replacement', () => {
  const weapon = parsePoe2Item(SAMPLE_CROSSBOW);
  const baseBuild = {
    name: 'TestMerc',
    className: 'Mercenary',
    ascendancy: 'Witchhunter',
    level: 70,
    source: 'sample',
    baseLife: 800,
    baseMana: 300,
    baseSpirit: 100,
    equipment: {},
  };

  const baseStats = calculateBuildStats(baseBuild);
  const withWeapon = calculateBuildStats(baseBuild, { 'Weapon 1': weapon });
  const deltas = computeStatDeltas(baseStats, withWeapon);

  const lifeDelta = deltas.find((d) => d.key === 'life');
  const fireDelta = deltas.find((d) => d.key === 'fireRes');
  const dpsDelta = deltas.find((d) => d.key === 'weaponDps');

  assert.equal(lifeDelta?.diff, 80);
  assert.equal(fireDelta?.diff, 35);
  assert.equal(dpsDelta?.diff, 120);
  // Local weapon attack speed mod should not be double-counted into global attackSpeedPct
  const asDelta = deltas.find((d) => d.key === 'attackSpeedPct');
  assert.equal(asDelta, undefined);
});

test('currencyExchange helpers format names, resolve icons, and compute ratios', () => {
  assert.equal(isCurrencyMetadata('Metadata/Items/Currency/CurrencyModValues'), true);
  assert.equal(isCurrencyMetadata('Metadata/Items/Gems/SkillGemFireball'), false);
  assert.equal(formatCurrencyMetadataName('Metadata/Items/Currency/CurrencyModValues'), 'Divine Orb');
  assert.equal(formatCurrencyMetadataName('Metadata/Items/Currency/CurrencyCustomShard2'), 'Custom Shard 2');

  const lookup = buildStaticIconLookup([
    { id: 'divine', text: 'Divine Orb', image_url: 'https://web.poecdn.com/divine.png', file_stem: 'currencymodvalues' },
  ]);
  const resolved = resolveCurrencyItemInfo('Metadata/Items/Currency/CurrencyModValues', lookup);
  assert.equal(resolved.name, 'Divine Orb');
  assert.equal(resolved.imageUrl, 'https://web.poecdn.com/divine.png');

  const ratio = computeMarketRatio({
    league: 'Standard',
    market_id: 'div-ex',
    market_pair: ['CurrencyModValues', 'CurrencyAddModToRare'],
    volume_traded: { CurrencyModValues: 10, CurrencyAddModToRare: 500 },
    lowest_stock: {},
    highest_stock: {},
    lowest_ratio: { CurrencyModValues: 1, CurrencyAddModToRare: 50 },
    highest_ratio: {},
  });
  assert.equal(ratio.baseToQuote, 50);
  assert.equal(ratio.quoteToBase, 0.02);
});

test('itemSets saves, loads, snapshots, and deletes sets via localStorage', () => {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };

  const weapon = parsePoe2Item(SAMPLE_CROSSBOW);
  const snapshot = buildEffectiveEquipmentSnapshot({}, { 'Weapon 1': weapon });
  assert.equal(snapshot['Weapon 1']?.name, 'Doom Volley');

  const statsSnapshot = calculateBuildStats({
    name: 'TestMerc',
    className: 'Mercenary',
    ascendancy: 'Witchhunter',
    level: 70,
    source: 'sample',
    baseLife: 800,
    baseMana: 300,
    baseSpirit: 100,
    equipment: {},
  });

  const saved = saveItemSet({
    name: 'Boss Set',
    buildName: 'TestMerc',
    baseEquipment: {},
    overrides: { 'Weapon 1': weapon },
    statsSnapshot,
  });

  const loaded = loadSavedItemSets();
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].name, 'Boss Set');

  const afterDelete = deleteSavedItemSet(saved.id);
  assert.equal(afterDelete.length, 0);
});

test('skillTree helpers format stats, find shortest paths, prune disconnected nodes, and summarize', () => {
  assert.equal(
    formatSkillStat('Excess Life Recovery is applied to [EnergyShield|Energy Shield] and [Shock]'),
    'Excess Life Recovery is applied to Energy Shield and Shock'
  );

  const mockTree = {
    tree: 'Default',
    bounds: { minX: -100, maxX: 100, minY: -100, maxY: 100 },
    classes: [
      {
        name: 'Witch',
        base_str: 7,
        base_dex: 7,
        base_int: 15,
        overridePairs: {},
        ascendancies: [],
      },
    ],
    nodes: {
      '1': { skill: 1, name: 'WITCH', stats: [], x: 0, y: 0, out: ['2'], in: [], classStartIndex: [0] },
      '2': { skill: 2, name: 'Spell Damage', stats: ['10% increased [Spell] Damage'], x: 10, y: 0, out: ['3'], in: ['1'] },
      '3': { skill: 3, name: 'Chaos Inoculation', stats: ['Maximum Life becomes 1'], x: 20, y: 0, out: [], in: ['2'], isKeystone: true, grantedIntelligence: 10 },
    },
    skillOverrides: {},
  };

  const adj = buildAdjacency(mockTree);
  const path = findShortestPath('1', '3', new Set(['1']), adj, mockTree);
  assert.deepEqual(path, ['2', '3']);

  const pruned = pruneDisconnected('1', new Set(['1', '3']), adj);
  assert.deepEqual(Array.from(pruned), ['1']);

  const summary = summarizeTreeStats(new Set(['1', '2', '3']), mockTree, 'Witch');
  assert.equal(summary.pointsUsed, 2);
  assert.equal(summary.int, 25);
  assert.ok(summary.stats.includes('10% increased Spell Damage'));

  const matches = searchTreeNodes('chaos', mockTree, 'Witch');
  assert.deepEqual(matches, ['3']);
});

test('summarizeTreeStats applies STR/DEX/INT choices on generic attribute nodes', () => {
  const attrTree = {
    tree: '0.1',
    bounds: { minX: 0, maxX: 100, minY: 0, maxY: 100 },
    classes: [
      {
        name: 'Witch',
        base_str: 7,
        base_dex: 7,
        base_int: 15,
        overridePairs: {},
        ascendancies: [],
      },
    ],
    nodes: {
      1: { skill: 1, name: 'Witch', stats: [], x: 0, y: 0, out: ['2', '3', '4'], in: [], classStartIndex: [0] },
      2: {
        skill: 2,
        name: 'Attribute',
        stats: ['+5 to any [Attributes|Attribute]'],
        x: 10,
        y: 0,
        out: [],
        in: ['1'],
        isGenericAttribute: true,
      },
      3: {
        skill: 3,
        name: 'Attribute',
        stats: ['+5 to any [Attributes|Attribute]'],
        x: 20,
        y: 0,
        out: [],
        in: ['1'],
        isGenericAttribute: true,
      },
      4: {
        skill: 4,
        name: 'Attribute',
        stats: ['+5 to any [Attributes|Attribute]'],
        x: 30,
        y: 0,
        out: [],
        in: ['1'],
        isGenericAttribute: true,
      },
    },
    skillOverrides: {},
  };

  const summary = summarizeTreeStats(
    new Set(['1', '2', '3', '4']),
    attrTree,
    'Witch',
    'None',
    { 2: 'str', 3: 'dex' }
  );

  assert.equal(summary.pointsUsed, 3);
  assert.equal(summary.str, 12);
  assert.equal(summary.dex, 12);
  assert.equal(summary.int, 15);
  assert.ok(summary.stats.includes('+5 to Strength'));
  assert.ok(summary.stats.includes('+5 to Dexterity'));
  assert.ok(summary.stats.includes('+5 to any Attribute'));
});

test('resolveNodeForClass applies override skill icon ID alongside name and stats', () => {
  const overrideTree = {
    tree: '0.1',
    bounds: { minX: 0, maxX: 100, minY: 0, maxY: 100 },
    classes: [
      {
        name: 'Witch',
        base_str: 7,
        base_dex: 7,
        base_int: 15,
        overridePairs: { 1755: 31707 },
        ascendancies: [],
      },
    ],
    nodes: {
      1755: {
        skill: 1755,
        name: 'Spell Damage',
        stats: ['10% increased Spell Damage'],
        x: 0,
        y: 0,
        out: [],
        in: [],
      },
    },
    skillOverrides: {
      31707: {
        skill: 31707,
        name: 'Spell and Minion Damage',
        stats: ['10% increased Spell Damage', 'Minions deal 10% increased Damage'],
      },
    },
  };

  const resolved = resolveNodeForClass('1755', overrideTree, 'Witch');
  assert.equal(resolved?.skill, 31707);
  assert.equal(resolved?.name, 'Spell and Minion Damage');
});

test('resolveItemIconUrl resolves unique, rare, superior, magic, and missing items', () => {
  const mockMap = {
    baseUrl: '/assets/items/images/',
    items: {
      Ghostwrithe: 'armours/bodyarmours/uniques/ghostwrithe.webp',
      'Tattered Robe': 'armours/bodyarmours/basetypes/bodyint01.webp',
      'Felt Cap': 'armours/helmets/basetypes/helmetdex02.webp',
      'Vaal Cuirass': 'armours/bodyarmours/basetypes/bodystr08.webp',
    },
  };

  assert.equal(
    resolveItemIconUrl({ name: 'Ghostwrithe', baseType: 'Tattered Robe', rarity: 'Unique' }, mockMap),
    '/assets/items/images/armours/bodyarmours/uniques/ghostwrithe.webp'
  );
  assert.equal(
    resolveItemIconUrl({ name: 'Dread Carapace', baseType: 'Vaal Cuirass', rarity: 'Rare' }, mockMap),
    '/assets/items/images/armours/bodyarmours/basetypes/bodystr08.webp'
  );
  assert.equal(
    resolveItemIconUrl({ name: 'Superior Felt Cap', baseType: 'Superior Felt Cap', rarity: 'Normal' }, mockMap),
    '/assets/items/images/armours/helmets/basetypes/helmetdex02.webp'
  );
  assert.equal(
    resolveItemIconUrl(
      { name: 'Healthy Felt Cap of the Lynx', baseType: 'Healthy Felt Cap of the Lynx', rarity: 'Magic' },
      mockMap
    ),
    '/assets/items/images/armours/helmets/basetypes/helmetdex02.webp'
  );
  assert.equal(
    resolveItemIconUrl({ name: 'Unknown Relic', baseType: 'Nonexistent Base', rarity: 'Rare' }, mockMap),
    null
  );
});

test('calculateBuildStats applies level, class base attributes, passives, overrides, and items together', () => {
  const tree = {
    tree: 'PoE2',
    bounds: { minX: -100, maxX: 100, minY: -100, maxY: 100 },
    classes: [
      {
        name: 'Warrior',
        base_str: 15,
        base_dex: 7,
        base_int: 7,
        overridePairs: { 10: 9010 },
        ascendancies: [
          {
            id: 'Titan',
            name: 'Titan',
            overridePairs: { 11: 9011 },
          },
        ],
      },
      {
        name: 'Witch',
        base_str: 7,
        base_dex: 7,
        base_int: 15,
        overridePairs: {},
        ascendancies: [],
      },
    ],
    nodes: {
      1: {
        skill: 1,
        name: 'Warrior Start',
        stats: [],
        x: 0,
        y: 0,
        out: ['10'],
        in: [],
        classStartIndex: [0],
      },
      10: {
        skill: 10,
        name: 'Generic Node',
        stats: ['10% increased Spell Damage'],
        x: 10,
        y: 0,
        out: ['11'],
        in: ['1'],
      },
      11: {
        skill: 11,
        name: 'Travel Attribute',
        stats: ['+5 to any Attribute'],
        isGenericAttribute: true,
        x: 20,
        y: 0,
        out: ['12'],
        in: ['10'],
      },
      12: {
        skill: 12,
        name: 'Robustness',
        stats: ['+20 to maximum Life', '10% increased maximum Life', '20% increased Armour'],
        grantedStrength: 10,
        x: 30,
        y: 0,
        out: [],
        in: ['11'],
      },
      13: {
        skill: 13,
        name: 'Minion Node',
        stats: ['Minions have 25% increased maximum Life'],
        x: 40,
        y: 0,
        out: [],
        in: ['12'],
      },
    },
    skillOverrides: {
      9010: {
        skill: 9010,
        name: 'Warrior Melee Override',
        stats: ['15% increased Physical Damage', '+10% to Fire Resistance'],
      },
      9011: {
        skill: 9011,
        name: 'Titan Hull',
        stats: ['+30 to Armour', '5% increased maximum Energy Shield'],
        isGenericAttribute: false,
      },
    },
  };

  const armourItem = parsePoe2Item(
    `Item Class: Body Armours
Rarity: Rare
Iron Shell
Plate Vest
--------
Armour: 200
Energy Shield: 100
--------
+50 to Maximum Life
+10 to Strength`,
    'Body Armour'
  );

  // Level 10 Warrior (Titan):
  // baseLife = 40 + 9*12 = 148, baseMana = 34 + 9*4 = 70
  // class base: str 15, dex 7, int 7
  // item: +200 armour, +100 ES, +50 life, +10 str
  // node 1 (start): skipped
  // node 10 (Warrior override 9010): +15% phys dmg, +10% fire res
  // node 11 (Titan override 9011): +30 armour, +5% max ES
  // node 12: +10 str, +20 flat life, +10% max life, +20% armour
  // node 13: minion-only, ignored for player life
  // Total Str = 15 + 10 + 10 = 35 -> +70 life
  // Flat Life = 148 + 50 + 20 + 70 = 288 -> * 1.10 = 317
  // Flat Armour = 200 + 30 = 230 -> * 1.20 = 276
  // Flat ES = 100 -> * 1.05 = 105
  // Mana = 70 + 7*2 = 84
  const warriorStats = calculateBuildStats(
    {
      name: 'TitanTest',
      className: 'Warrior',
      ascendancy: 'Titan',
      level: 10,
      source: 'sample',
      baseLife: 40 + 9 * 12,
      baseMana: 34 + 9 * 4,
      baseSpirit: 100,
      passiveNodes: [1, 10, 11, 12, 13],
      equipment: armourItem ? { 'Body Armour': armourItem } : {},
    },
    undefined,
    tree
  );

  assert.equal(warriorStats.strength, 35);
  assert.equal(warriorStats.dexterity, 7);
  assert.equal(warriorStats.intelligence, 7);
  assert.equal(warriorStats.life, 317);
  assert.equal(warriorStats.mana, 84);
  assert.equal(warriorStats.armour, 276);
  assert.equal(warriorStats.energyShield, 105);
  assert.equal(warriorStats.fireRes, 10);
  assert.equal(warriorStats.increasedPhysicalDamage, 15);
  assert.equal(warriorStats.increasedSpellDamage, 0);

  // Witch without overrides on node 10 & using generic attribute choice 'int' on node 11
  const witchStats = calculateBuildStats(
    {
      name: 'WitchTest',
      className: 'Witch',
      ascendancy: 'None',
      level: 10,
      source: 'sample',
      baseLife: 40 + 9 * 12,
      baseMana: 34 + 9 * 4,
      baseSpirit: 100,
      passiveNodes: [10, 11],
      attributeChoices: { 11: 'int' },
      equipment: {},
    },
    undefined,
    tree
  );

  assert.equal(witchStats.intelligence, 20); // 15 base + 5 generic choice
  assert.equal(witchStats.mana, 70 + 20 * 2);
  assert.equal(witchStats.increasedSpellDamage, 10);
  assert.equal(witchStats.increasedPhysicalDamage, 0);
});

test('poe2Mods searches templates with live numbers and validates against catalog', async () => {
  const {
    BUILTIN_POE2_MODS,
    searchPoe2Mods,
    validateModAgainstCatalog,
  } = await import('../.test-dist/lib/poe2Mods.js');

  const results = searchPoe2Mods(BUILTIN_POE2_MODS, '80 life', 5);
  assert.ok(results.length >= 1);
  assert.equal(results[0].preview, '+80 to Maximum Life');
  assert.equal(results[0].isComplete, true);
  assert.equal(results[0].calculated, true);

  assert.deepEqual(validateModAgainstCatalog('+80 to Maximum Life', BUILTIN_POE2_MODS), {
    valid: true,
    text: '+80 to Maximum Life',
  });
  assert.deepEqual(validateModAgainstCatalog('Adds 10 to 25 Fire Damage', BUILTIN_POE2_MODS), {
    valid: true,
    text: 'Adds 10 to 25 Fire Damage',
  });
  assert.deepEqual(validateModAgainstCatalog('+# to Maximum Life', BUILTIN_POE2_MODS), {
    valid: false,
  });
  assert.deepEqual(validateModAgainstCatalog('+999 to Fake Stat', BUILTIN_POE2_MODS), {
    valid: false,
  });
});

test('parsePob2Xml extracts multiple skill groups with levels, quality, slots, and gemCatalog helpers', () => {
  const {
    resolveGemCatalogEntry,
    resolveGemIconUrl,
    getGemAttributeTone,
  } = require('../.test-dist/lib/gemCatalog.js');

  const multiSkillXml = `<?xml version="1.0" encoding="UTF-8"?>
  <PathOfBuilding>
    <Build level="80" className="Witch" ascendClassName="Infernalist" mainSocketGroup="2" />
    <Skills activeSkillSet="1">
      <SkillSet id="1">
        <Skill slot="Body Armour" enabled="true">
          <Gem nameSpec="Arctic Armour" skillId="ArcticArmour" level="18" quality="10" enabled="true" />
        </Skill>
        <Skill slot="Weapon 1" label="Bossing" enabled="true">
          <Gem nameSpec="Arc" skillId="Arc" level="20" quality="20" enabled="true" />
          <Gem nameSpec="Arcane Surge" skillId="ArcaneSurgeSupport" level="19" enabled="true" />
          <Gem nameSpec="Disabled Support" skillId="DisabledSupport" level="1" enabled="false" />
        </Skill>
      </SkillSet>
    </Skills>
    <Items />
  </PathOfBuilding>`;

  const build = parsePob2Xml(multiSkillXml);
  assert.equal(build.skills?.length, 2);
  assert.equal(build.skills?.[0].slot, 'Body Armour');
  assert.equal(build.skills?.[0].isMainSkill, false);
  assert.equal(build.skills?.[1].label, 'Bossing');
  assert.equal(build.skills?.[1].isMainSkill, true);
  assert.equal(build.skills?.[1].activeGem?.name, 'Arc');
  assert.equal(build.skills?.[1].activeGem?.level, 20);
  assert.equal(build.skills?.[1].activeGem?.quality, 20);
  assert.equal(build.skills?.[1].supports.length, 2);
  assert.equal(build.skills?.[1].supports[1].enabled, false);
  assert.equal(build.mainSkill?.mainSkill, 'Arc');
  assert.equal(build.mainSkill?.supportCount, 1);

  const mockCatalog = {
    count: 2,
    gems: {
      Arc: {
        id: 'Arc',
        isSupport: false,
        description: 'An arc of Lightning stretches from the caster.',
        tags: ['intelligence', 'Spell'],
      },
      'Aftershock I': {
        id: 'AftershockSupport',
        isSupport: true,
        description: 'Supports Slam skills.',
        tags: ['strength', 'Support'],
      },
    },
  };

  assert.equal(resolveGemCatalogEntry('Arc', undefined, mockCatalog)?.id, 'Arc');
  assert.equal(
    resolveGemCatalogEntry('Aftershock Support', undefined, mockCatalog)?.id,
    'AftershockSupport'
  );
  assert.equal(getGemAttributeTone(['intelligence', 'Spell']), 'int');
  assert.equal(getGemAttributeTone(['strength']), 'str');

  const mockIcons = {
    baseUrl: '/assets/items/images/',
    items: {
      Arc: 'gems/new/arcskillgem.webp',
      'Aftershock I': 'gems/new/newsupport/aftershocksupportgem.webp',
    },
  };
  assert.equal(
    resolveGemIconUrl('Arc', mockIcons),
    '/assets/items/images/gems/new/arcskillgem.webp'
  );
  assert.equal(
    resolveGemIconUrl('Aftershock Support', mockIcons),
    '/assets/items/images/gems/new/newsupport/aftershocksupportgem.webp'
  );
});

test('calculateSkillDamage links skill DPS to items, skill tree passives, character level, and supports', () => {
  const { calculateSkillDamage } = require('../.test-dist/lib/skillDamageCalculator.js');

  const baseTree = {
    nodes: {
      1: {
        skill: 1,
        name: 'Lightning Focus',
        stats: ['30% increased Lightning Damage', '10% increased Cast Speed'],
        out: [],
        in: [],
      },
    },
    groups: {},
    classes: [{ name: 'Witch', base_str: 10, base_dex: 10, base_int: 30 }],
  };

  const gemCatalog = {
    count: 2,
    gems: {
      Arc: {
        id: 'Arc',
        isSupport: false,
        description: 'Arc',
        tags: ['intelligence', 'Spell', 'Projectile', 'Lightning'],
        castTimeMs: 1000,
        baseCritPct: 5,
        levels: {
          '20': { min: 100, max: 300, damageType: 'lightning' },
        },
      },
      'Controlled Destruction': {
        id: 'ControlledDestructionSupport',
        isSupport: true,
        description: 'More spell dmg, cannot crit',
        tags: ['Support', 'Spell'],
        supportMods: { moreDamagePct: 30, cannotCrit: true },
      },
    },
  };

  const skillGroup = {
    id: 'sg1',
    slotIndex: 1,
    isMainSkill: true,
    enabled: true,
    activeGem: { name: 'Arc', isSupport: false, level: 20, quality: 20, enabled: true },
    supports: [
      { name: 'Controlled Destruction', isSupport: true, level: 20, enabled: true },
    ],
  };

  const lowBuild = {
    name: 'TestWitch',
    className: 'Witch',
    ascendancy: 'None',
    level: 20,
    source: 'sample',
    baseLife: 200,
    baseMana: 100,
    baseSpirit: 100,
    passiveNodes: [],
    equipment: {},
  };

  const highBuild = {
    ...lowBuild,
    level: 80,
    passiveNodes: [1],
    equipment: {
      'Weapon 1': parsePoe2Item(
        `Item Class: Wands
Rarity: Rare
Storm Wand
Attuned Wand
--------
Item Level: 75
--------
50% increased Spell Damage
Adds 10 to 30 Lightning Damage to Spells`,
        'Weapon 1'
      ),
    },
  };

  const lowStats = calculateBuildStats(lowBuild, undefined, baseTree);
  const highStats = calculateBuildStats(highBuild, undefined, baseTree);

  const lowDmg = calculateSkillDamage(skillGroup, lowBuild, lowStats, lowBuild.equipment, gemCatalog);
  const highDmg = calculateSkillDamage(skillGroup, highBuild, highStats, highBuild.equipment, gemCatalog);

  assert.ok(lowDmg && highDmg);
  assert.equal(lowDmg.critChancePct, 0); // Controlled Destruction cannotCrit
  assert.equal(lowDmg.moreMultiplier, 1.3);
  assert.ok(highDmg.increasedPct > lowDmg.increasedPct);
  assert.ok(highDmg.hitsPerSecond > lowDmg.hitsPerSecond);
  assert.ok(highDmg.totalDps > lowDmg.totalDps * 1.5);
});

test('calculateBuildStats applies PoE 2 attribute bonuses without double-counting granted* stats', () => {
  const tree = {
    tree: 'PoE2',
    bounds: { minX: 0, maxX: 100, minY: 0, maxY: 100 },
    classes: [
      {
        name: 'Ranger',
        base_str: 7,
        base_dex: 15,
        base_int: 7,
        overridePairs: {},
        ascendancies: [],
      },
    ],
    nodes: {
      1: { skill: 1, name: 'Ranger Start', stats: [], x: 0, y: 0, out: ['2'], in: [], classStartIndex: [0] },
      2: {
        skill: 2,
        name: 'Versatile Arms',
        stats: ['+10 to [Strength|Strength] and [Dexterity|Dexterity]', '10% increased [Accuracy] Rating'],
        grantedStrength: 10,
        grantedDexterity: 10,
        x: 10,
        y: 0,
        out: ['3'],
        in: ['1'],
      },
      3: {
        skill: 3,
        name: 'All Attributes',
        stats: ['+3 to all [Attributes|Attributes]'],
        grantedStrength: 3,
        grantedDexterity: 3,
        grantedIntelligence: 3,
        x: 20,
        y: 0,
        out: ['4'],
        in: ['2'],
      },
      4: {
        skill: 4,
        name: 'Attribute',
        stats: ['+5 to any [Attributes|Attribute]'],
        isGenericAttribute: true,
        x: 30,
        y: 0,
        out: [],
        in: ['3'],
      },
    },
    skillOverrides: {},
  };

  // Level 10 Ranger:
  // str = 7 (base) + 10 (node 2) + 3 (node 3) = 20 -> +40 Life
  // dex = 15 (base) + 10 (node 2) + 3 (node 3) + 5 (node 4 choice) = 33 -> +198 Accuracy
  // int = 7 (base) + 3 (node 3) = 10 -> +20 Mana
  // Base Accuracy = 10 * 6 = 60; total = (60 + 198) * 1.10 = 284
  const stats = calculateBuildStats(
    {
      name: 'RangerTest',
      className: 'Ranger',
      ascendancy: 'None',
      level: 10,
      source: 'sample',
      baseLife: 40 + 9 * 12,
      baseMana: 34 + 9 * 4,
      baseSpirit: 100,
      passiveNodes: [1, 2, 3, 4],
      attributeChoices: { 4: 'dex' },
      equipment: {},
    },
    undefined,
    tree
  );

  assert.equal(stats.strength, 20);
  assert.equal(stats.dexterity, 33);
  assert.equal(stats.intelligence, 10);
  assert.equal(stats.life, 40 + 9 * 12 + 20 * 2);
  assert.equal(stats.mana, 34 + 9 * 4 + 10 * 2);
  assert.equal(stats.accuracy, 284);
});

test('calculateSkillDamage handles minion-only, dot-only, and fallback support gems accurately', () => {
  const catalog = {
    count: 4,
    gems: {
      'Skeletal Arsonist': {
        id: 'SkeletalArsonist',
        isSupport: false,
        description: 'Summons skeleton arsonists.',
        tags: ['intelligence', 'Fire', 'grants_active_skill', 'Minion', 'Persistent'],
      },
      'Flame Wall': {
        id: 'FlameWall',
        isSupport: false,
        description: 'Create a wall of Fire.',
        tags: ['intelligence', 'Fire', 'grants_active_skill', 'Spell', 'AoE'],
        castTimeMs: 1000,
        baseCritPct: 5,
        levels: {
          2: { min: 7, max: 11, damageType: 'fire' },
        },
      },
      Unearth: {
        id: 'Unearth',
        isSupport: false,
        description: 'Raise spikes of bone.',
        tags: ['intelligence', 'Fire', 'grants_active_skill', 'Spell', 'Minion', 'AoE'],
        castTimeMs: 950,
        baseCritPct: 5,
        levels: {
          3: { min: 7, max: 11, damageType: 'physical' },
        },
      },
      'Brutality I': {
        id: 'BrutalitySupport',
        isSupport: true,
        description: 'Supports any Skill that deals damage, boosting its Physical damage.',
        tags: ['strength', 'support'],
      },
    },
  };

  const baseStats = calculateBuildStats({
    name: 'WitchTest',
    className: 'Witch',
    ascendancy: 'None',
    level: 10,
    source: 'sample',
    baseLife: 148,
    baseMana: 70,
    baseSpirit: 100,
    equipment: {},
  });
  baseStats.increasedSpellDamage = 60;

  const minionRes = calculateSkillDamage(
    {
      id: 'g1',
      slotIndex: 1,
      isMainSkill: true,
      enabled: true,
      activeGem: { name: 'Skeletal Arsonist', level: 3, isSupport: false, enabled: true, socketIndex: 0 },
      supports: [],
    },
    { level: 10, equipment: {} },
    baseStats,
    {},
    catalog
  );
  assert.equal(minionRes?.mode, 'minion');
  assert.equal(minionRes?.totalDps, 0);
  assert.equal(minionRes?.hasBaseData, false);

  const dotRes = calculateSkillDamage(
    {
      id: 'g2',
      slotIndex: 2,
      isMainSkill: false,
      enabled: true,
      activeGem: { name: 'Flame Wall', level: 2, isSupport: false, enabled: true, socketIndex: 0 },
      supports: [],
    },
    { level: 10, equipment: {} },
    baseStats,
    {},
    catalog
  );
  assert.equal(dotRes?.mode, 'dot');
  assert.equal(dotRes?.critChancePct, 0);
  assert.equal(dotRes?.hitsPerSecond, 1);
  // 9 * (1 + 0.6) = 14.4
  assert.equal(dotRes?.totalDps, 14.4);

  assert.deepEqual(resolveFallbackSupportMods('Brutality I'), { moreDamagePct: 25 });
  const unearthRes = calculateSkillDamage(
    {
      id: 'g3',
      slotIndex: 3,
      isMainSkill: false,
      enabled: true,
      activeGem: { name: 'Unearth', level: 3, isSupport: false, enabled: true, socketIndex: 0 },
      supports: [{ name: 'Brutality I', level: 3, isSupport: true, enabled: true, socketIndex: 0 }],
    },
    { level: 10, equipment: {} },
    baseStats,
    {},
    catalog
  );
  assert.equal(unearthRes?.mode, 'spell');
  assert.equal(unearthRes?.moreMultiplier, 1.25);
  assert.ok((unearthRes?.totalDps ?? 0) > 19 && (unearthRes?.totalDps ?? 0) < 20.5);
});

test('resolveClassAndAscendancy maps ascendancies to base classes and includes Druid', () => {
  const {
    POE2_CLASS_ASCENDANCIES,
    resolveClassAndAscendancy,
  } = require('../.test-dist/types/poe.js');

  assert.ok(POE2_CLASS_ASCENDANCIES.Druid.includes('Oracle'));
  assert.ok(POE2_CLASS_ASCENDANCIES.Druid.includes('Shaman'));
  assert.ok(POE2_CLASS_ASCENDANCIES.Witch.includes('Abyssal Lich'));
  assert.ok(POE2_CLASS_ASCENDANCIES.Sorceress.includes('Disciple of Varashta'));

  assert.deepEqual(resolveClassAndAscendancy('Stormweaver'), {
    className: 'Sorceress',
    ascendancy: 'Stormweaver',
  });
  assert.deepEqual(resolveClassAndAscendancy('Oracle'), {
    className: 'Druid',
    ascendancy: 'Oracle',
  });
  assert.deepEqual(resolveClassAndAscendancy('Mercenary'), {
    className: 'Mercenary',
    ascendancy: 'None',
  });
});

test('calculateSkillDamage does not apply artificial levelFactor and poe2-gems.json has clean Fire tags', () => {
  const fs = require('node:fs');
  const catalog = JSON.parse(fs.readFileSync('public/data/poe2-gems.json', 'utf8'));

  assert.ok(!catalog.gems['Ice Nova'].tags.includes('Fire'));
  assert.ok(!catalog.gems['Essence Drain'].tags.includes('Fire'));
  assert.ok(catalog.gems['Fireball'].tags.includes('Fire'));

  const stats = calculateBuildStats({
    name: 'Test',
    className: 'Sorceress',
    ascendancy: 'None',
    level: 90,
    source: 'sample',
    baseLife: 40,
    baseMana: 34,
    baseSpirit: 100,
    equipment: {},
  });

  const res = calculateSkillDamage(
    {
      id: 'g-icenova',
      slotIndex: 1,
      isMainSkill: true,
      enabled: true,
      activeGem: { name: 'Ice Nova', level: 1, isSupport: false, enabled: true, socketIndex: 0 },
      supports: [],
    },
    { level: 90, equipment: {} },
    stats,
    {},
    catalog
  );

  // Ice Nova lv1: min 6, max 8 -> baseHit = 7 (no artificial +0.2%/level bonus)
  assert.equal(res?.baseHit, 7);
});

test('Phase 2: spell baseCritPct, attack damageEffectiveness/attackSpeed, utility mode, and tiered supports', () => {
  const fs = require('node:fs');
  const catalog = JSON.parse(fs.readFileSync('public/data/poe2-gems.json', 'utf8'));

  assert.equal(catalog.gems.Spark.baseCritPct, 9);
  assert.equal(catalog.gems.Bonestorm.baseCritPct, 15);
  assert.equal(catalog.gems.Comet.baseCritPct, 13);

  assert.deepEqual(resolveFallbackSupportMods('Rapid Attacks II'), { moreAttackSpeedPct: 25 });
  assert.deepEqual(resolveFallbackSupportMods('Pure Brutality'), { moreDamagePct: 35 });

  const weapon = parsePoe2Item(
    `Item Class: Two Hand Maces
Rarity: Rare
Test Maul
Temple Maul
--------
Physical Damage: 80-120
Critical Hit Chance: 5.00%
Attacks per Second: 1.20
--------
Item Level: 70`,
    'Weapon 1'
  );

  const build = {
    name: 'WarTest',
    className: 'Warrior',
    ascendancy: 'Titan',
    level: 70,
    source: 'sample',
    baseLife: 868,
    baseMana: 310,
    baseSpirit: 100,
    equipment: { 'Weapon 1': weapon },
  };
  const stats = calculateBuildStats(build);

  const slamDmg = calculateSkillDamage(
    {
      id: 'g-slam',
      slotIndex: 1,
      isMainSkill: true,
      enabled: true,
      activeGem: { name: 'Rolling Slam', level: 15, isSupport: false, enabled: true, socketIndex: 0 },
      supports: [{ name: 'Supercritical', level: 15, isSupport: true, enabled: true, socketIndex: 0 }],
    },
    build,
    stats,
    build.equipment,
    catalog
  );

  // Weapon avg = 100; Rolling Slam 140% damageEffectiveness -> baseHit = 140
  assert.equal(slamDmg?.mode, 'attack');
  assert.equal(slamDmg?.baseHit, 140);
  // Weapon APS 1.2 * 75% attackSpeedPct = 0.9
  assert.equal(slamDmg?.hitsPerSecond, 0.9);
  // Supercritical: -20% more crit chance (5% * 0.8 = 4%), +50% crit damage bonus (250%)
  assert.equal(slamDmg?.critChancePct, 4);
  assert.equal(slamDmg?.critMultiplierPct, 250);

  const curseDmg = calculateSkillDamage(
    {
      id: 'g-curse',
      slotIndex: 2,
      isMainSkill: false,
      enabled: true,
      activeGem: { name: 'Temporal Chains', level: 15, isSupport: false, enabled: true, socketIndex: 0 },
      supports: [],
    },
    build,
    stats,
    build.equipment,
    catalog
  );
  assert.equal(curseDmg?.mode, 'utility');
  assert.equal(curseDmg?.totalDps, 0);
  assert.equal(curseDmg?.hasBaseData, false);
});

test('Phase 3: +gem levels, Gain as Extra, Quiver/Dual Wield, DoT, and Minion/Totem stats', () => {
  const fs = require('node:fs');
  const catalog = JSON.parse(fs.readFileSync('public/data/poe2-gems.json', 'utf8'));

  const wand = parsePoe2Item(
    `Item Class: Wands
Rarity: Rare
Storm Wand
Attuned Wand
--------
Item Level: 75
--------
+2 to Level of all Spell Skills
+1 to Level of all Lightning Skills
Gain 20% of Damage as Extra Cold Damage`,
    'Weapon 1'
  );

  const spellBuild = {
    name: 'SorcTest',
    className: 'Sorceress',
    ascendancy: 'Stormweaver',
    level: 80,
    source: 'sample',
    baseLife: 988,
    baseMana: 350,
    baseSpirit: 100,
    equipment: { 'Weapon 1': wand },
  };
  const spellStats = calculateBuildStats(spellBuild);
  assert.equal(spellStats.gemLevelBonusSpell, 2);
  assert.equal(spellStats.gemLevelBonusLightning, 1);
  assert.equal(spellStats.gainAsExtraColdPct, 20);

  const arcDmg = calculateSkillDamage(
    {
      id: 'g-arc',
      slotIndex: 1,
      isMainSkill: true,
      enabled: true,
      activeGem: { name: 'Arc', level: 20, isSupport: false, enabled: true, socketIndex: 0 },
      supports: [],
    },
    spellBuild,
    spellStats,
    spellBuild.equipment,
    catalog
  );
  // Base 20 + 2 (Spell) + 1 (Lightning) = 23
  assert.equal(arcDmg?.gemLevelUsed, 23);
  // Arc lv23: min 45, max 859 -> avg 452 * 1.2 (20% extra) = 542.4
  assert.equal(arcDmg?.baseHit, 542.4);

  const bow = parsePoe2Item(
    `Item Class: Bows
Rarity: Rare
Wind Bow
Shortbow
--------
Physical Damage: 50-100
Critical Hit Chance: 5.00%
Attacks per Second: 1.50
--------
Item Level: 60`,
    'Weapon 1'
  );
  const quiver = parsePoe2Item(
    `Item Class: Quivers
Rarity: Rare
Storm Quiver
Visceral Quiver
--------
Item Level: 60
--------
Adds 10 to 20 Lightning Damage to Attacks
20% increased Attack Speed`,
    'Weapon 2'
  );
  const rangerBuild = {
    name: 'RangerTest',
    className: 'Ranger',
    ascendancy: 'Deadeye',
    level: 60,
    source: 'sample',
    baseLife: 748,
    baseMana: 270,
    baseSpirit: 100,
    equipment: { 'Weapon 1': bow, 'Weapon 2': quiver },
  };
  const rangerStats = calculateBuildStats(rangerBuild);
  assert.equal(rangerStats.addedAttackFlatDamage, 15);
  assert.equal(rangerStats.attackSpeedPct, 20);

  const laDmg = calculateSkillDamage(
    {
      id: 'g-la',
      slotIndex: 1,
      isMainSkill: true,
      enabled: true,
      activeGem: { name: 'Lightning Arrow', level: 15, isSupport: false, enabled: true, socketIndex: 0 },
      supports: [],
    },
    rangerBuild,
    rangerStats,
    rangerBuild.equipment,
    catalog
  );
  // (75 + 15) * 1.25 (Lightning Arrow 125%) = 112.5
  assert.equal(laDmg?.baseHit, 112.5);
  assert.equal(laDmg?.hitsPerSecond, 1.8);
});

test('PoB2 Config XML parsing, buffs, custom mods, and enemy mitigation/shock scaling', () => {
  const xmlWithConfig = `<PathOfBuilding>
    <Build level="82" className="Sorceress" ascendClassName="Stormweaver" mainSocketGroup="1"/>
    <Tree activeSpec="1"><Spec nodes="1"/></Tree>
    <Skills activeSkillSet="1">
      <SkillSet id="1">
        <Skill enabled="true" mainActiveSkill="1">
          <Gem nameSpec="Spark" skillId="Spark" level="20" quality="0" enabled="true"/>
        </Skill>
      </SkillSet>
    </Skills>
    <Items activeItemSet="1"><ItemSet id="1"/></Items>
    <Config activeConfigSet="1">
      <ConfigSet id="1" title="Default">
        <Input name="enemyIsBoss" string="Pinnacle"/>
        <Input name="resistancePenalty" number="-60"/>
        <Input name="buffOnslaught" boolean="true"/>
        <Input name="buffArcaneSurge" boolean="true"/>
        <Input name="tailwindStacks" number="5"/>
        <Input name="conditionEnemyShocked" boolean="true"/>
        <Input name="conditionShockEffect" number="20"/>
        <Input name="enemyLightningExposure" boolean="true"/>
        <CustomModifierBlock title="Default" enabled="true">
          +30% to Fire Resistance
          +15% to Lightning Resistance
        </CustomModifierBlock>
      </ConfigSet>
    </Config>
  </PathOfBuilding>`;

  const parsed = parsePob2Xml(xmlWithConfig);
  assert.equal(parsed.config?.enemyIsBoss, 'Pinnacle');
  assert.equal(parsed.config?.resistancePenalty, -60);
  assert.equal(parsed.config?.buffOnslaught, true);
  assert.equal(parsed.config?.buffArcaneSurge, true);
  assert.equal(parsed.config?.tailwindStacks, 5);
  assert.equal(parsed.config?.conditionEnemyShocked, true);
  assert.equal(parsed.config?.enemyLightningExposure, true);
  assert.equal(parsed.config?.customMods?.length, 2);

  const stats = calculateBuildStats(parsed);
  // -60 penalty + 30 custom Fire Res = -30; -60 + 15 custom Lightning Res = -45
  assert.equal(stats.fireRes, -30);
  assert.equal(stats.lightningRes, -45);
  assert.equal(stats.coldRes, -60);
  // Onslaught (+20% atk/cast) + Arcane Surge (+15% cast) + 5 Tailwind (+10% atk/cast)
  assert.equal(stats.attackSpeedPct, 30);
  assert.equal(stats.castSpeedPct, 45);

  // PoE 2 Armour DR (up to 90%) & Evasion (up to 95%)
  assert.ok(estimatePhysMitigationFrac(50000, 82, 'None') > 0.75);
  assert.ok(estimatePhysMitigationFrac(500000, 82, 'None') <= 0.9);
  assert.ok(estimateEvadeChanceFrac(500000, 82) > 0.75);
  assert.ok(estimateEvadeChanceFrac(500000, 82) <= 0.95);

  // Pinnacle boss has 50% base ele res; boss exposure is halved (10%), leaving 40% res -> 0.60x
  // With 20% Shock -> 0.60 * 1.20 = 0.72x enemy mitigation multiplier
  const sparkCatalog = {
    version: '1.0',
    gems: {
      Spark: {
        name: 'Spark',
        isSupport: false,
        tags: ['Spell', 'Lightning', 'Projectile'],
        castTimeMs: 700,
        levels: {
          '20': { min: 100, max: 100, damageType: 'lightning' },
        },
      },
    },
  };
  const sparkDmg = calculateSkillDamage(
    parsed.skills[0],
    parsed,
    stats,
    parsed.equipment,
    sparkCatalog
  );
  assert.equal(sparkDmg?.enemyMitigationMult, 0.72);
});
