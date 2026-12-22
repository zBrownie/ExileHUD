import { CharacterBuild } from '../types/poe';
import { parsePoe2Item } from './itemParser';

export const SAMPLE_CROSSBOW_TEXT = `Item Class: Crossbows
Rarity: Rare
Vortex Piercer
Dyad Crossbow
--------
Physical Damage: 72-168 (augmented)
Elemental Damage: 24-48 (augmented)
Critical Hit Chance: 6.50%
Attacks per Second: 1.65 (augmented)
Reload Time: 0.75
--------
Requirements:
Level: 65
Str: 78
Dex: 78
--------
Sockets: S S
--------
Item Level: 78
--------
112% increased Physical Damage
Adds 24 to 48 Lightning Damage
14% increased Attack Speed
+28% to Critical Damage Bonus
+18 to Dexterity`;

export const SAMPLE_BODY_ARMOUR_TEXT = `Item Class: Body Armours
Rarity: Rare
Dread Carapace
Vaal Cuirass
--------
Armour: 685 (augmented)
Energy Shield: 142 (augmented)
--------
Requirements:
Level: 68
Str: 112
Int: 45
--------
Item Level: 80
--------
+118 to Maximum Life
+42% to Fire Resistance
+36% to Cold Resistance
+22% to Chaos Resistance
+28 to Spirit`;

export const SAMPLE_RING_TEXT = `Item Class: Rings
Rarity: Rare
Storm Loop
Ruby Ring
--------
Requirements:
Level: 60
--------
Item Level: 76
--------
+28% to Fire Resistance (implicit)
--------
+74 to Maximum Life
+35% to Lightning Resistance
+24% to Cold Resistance
Adds 12 to 24 Lightning Damage to Attacks
+24 to Strength`;

export function createEmptyBuild(): CharacterBuild {
  return {
    name: 'Exile',
    className: 'Mercenary',
    ascendancy: '',
    level: 1,
    source: 'sample',
    baseLife: 40,
    baseMana: 34,
    baseSpirit: 100,
    equipment: {},
  };
}

export function createSampleBuild(): CharacterBuild {
  const starterWeapon = parsePoe2Item(
    `Item Class: Crossbows
Rarity: Rare
Iron Fang
Sturdy Crossbow
--------
Physical Damage: 58-122
Critical Hit Chance: 5.00%
Attacks per Second: 1.45
--------
Item Level: 68
--------
82% increased Physical Damage
+14 to Dexterity`,
    'Weapon 1'
  );

  const starterBody = parsePoe2Item(
    `Item Class: Body Armours
Rarity: Rare
Rust Shell
Plate Vest
--------
Armour: 420
--------
Item Level: 66
--------
+75 to Maximum Life
+28% to Fire Resistance`,
    'Body Armour'
  );

  const starterHelm = parsePoe2Item(
    `Item Class: Helmets
Rarity: Rare
Gale Crown
Iron Helm
--------
Armour: 210
Energy Shield: 65
--------
Item Level: 67
--------
+62 to Maximum Life
+31% to Cold Resistance
+19% to Lightning Resistance`,
    'Helmet'
  );

  return {
    name: 'Kaelen_Mercenary',
    className: 'Mercenary',
    ascendancy: 'Witchhunter',
    level: 74,
    source: 'sample',
    baseLife: 40 + 73 * 12,
    baseMana: 34 + 73 * 4,
    baseSpirit: 100,
    mainSkill: {
      mainSkill: 'Arc',
      supportCount: 3,
      supports: ['Arcane Surge', 'Lightning Penetration', 'Controlled Destruction'],
    },
    skills: [
      {
        id: 'sample-skill-1',
        slotIndex: 1,
        slot: 'Weapon 1',
        isMainSkill: true,
        enabled: true,
        activeGem: {
          name: 'Arc',
          isSupport: false,
          level: 17,
          quality: 12,
          enabled: true,
          socketIndex: 0,
          cost: 'Mana: 28',
        },
        supports: [
          { name: 'Arcane Surge', isSupport: true, level: 17, enabled: true, socketIndex: 0 },
          {
            name: 'Lightning Penetration',
            isSupport: true,
            level: 17,
            enabled: true,
            socketIndex: 1,
          },
          {
            name: 'Controlled Destruction',
            isSupport: true,
            level: 17,
            enabled: true,
            socketIndex: 2,
          },
        ],
      },
      {
        id: 'sample-skill-2',
        slotIndex: 2,
        slot: 'Body Armour',
        isMainSkill: false,
        enabled: true,
        activeGem: {
          name: 'Arctic Armour',
          isSupport: false,
          level: 16,
          quality: 5,
          enabled: true,
          socketIndex: 0,
          cost: 'Spirit: 30',
        },
        supports: [
          { name: 'Clarity', isSupport: true, level: 16, enabled: true, socketIndex: 0 },
        ],
      },
    ],
    equipment: {
      ...(starterWeapon ? { 'Weapon 1': starterWeapon } : {}),
      ...(starterBody ? { 'Body Armour': starterBody } : {}),
      ...(starterHelm ? { Helmet: starterHelm } : {}),
    },
  };
}
