import { EquipSlot, ItemRarity } from '../types/poe';

export interface CatalogItemEntry {
  id: string;
  name: string;
  baseType: string;
  slot: EquipSlot;
  rarity: ItemRarity;
  tags: string[];
  rawText: string;
}

export const POE2_ITEM_CATALOG: CatalogItemEntry[] = [
  {
    id: 'cat-ghostwrithe',
    name: 'Ghostwrithe',
    baseType: 'Tattered Robe',
    slot: 'Body Armour',
    rarity: 'Unique',
    tags: ['ES', 'Chaos Res', 'Life to ES'],
    rawText: `Item Class: Body Armours
Rarity: Unique
Ghostwrithe
Tattered Robe
--------
Energy Shield: 195 (augmented)
--------
Item Level: 75
--------
+110 to Maximum Energy Shield
+35% to Chaos Resistance
50% of Maximum Life Converted to Energy Shield`,
  },
  {
    id: 'cat-goldrim',
    name: 'Goldrim',
    baseType: 'Felt Cap',
    slot: 'Helmet',
    rarity: 'Unique',
    tags: ['Elemental Res', 'Leveling', 'Evasion'],
    rawText: `Item Class: Helmets
Rarity: Unique
Goldrim
Felt Cap
--------
Evasion Rating: 85 (augmented)
--------
Item Level: 45
--------
+38% to all Elemental Resistances
+10% to Physical Damage Reduction`,
  },
  {
    id: 'cat-pillar',
    name: 'Pillar of the Caged God',
    baseType: 'Long Quarterstaff',
    slot: 'Weapon 1',
    rarity: 'Unique',
    tags: ['Attribute Stacker', 'Quarterstaff', 'Monk'],
    rawText: `Item Class: Quarterstaves
Rarity: Unique
Pillar of the Caged God
Long Quarterstaff
--------
Physical Damage: 38-64
Critical Hit Chance: 10.00%
Attacks per Second: 1.40
--------
Item Level: 70
--------
10% increased Attack Speed per 10 Dexterity
10% increased Weapon Damage per 5 Strength`,
  },
  {
    id: 'cat-widowhail',
    name: 'Widowhail',
    baseType: 'Crude Bow',
    slot: 'Weapon 1',
    rarity: 'Unique',
    tags: ['Bow', 'Quiver Scaling', 'Ranger'],
    rawText: `Item Class: Bows
Rarity: Unique
Widowhail
Crude Bow
--------
Physical Damage: 24-46
Critical Hit Chance: 5.00%
Attacks per Second: 1.35
--------
Item Level: 75
--------
240% increased Bonuses gained from Equipped Quiver`,
  },
  {
    id: 'cat-astramentis',
    name: 'Astramentis',
    baseType: 'Stellar Amulet',
    slot: 'Amulet',
    rarity: 'Unique',
    tags: ['Attributes', 'Str', 'Dex', 'Int'],
    rawText: `Item Class: Amulets
Rarity: Unique
Astramentis
Stellar Amulet
--------
Item Level: 80
--------
+7 to all Attributes (implicit)
--------
+105 to all Attributes
-4 Physical Damage taken from Attack Hits`,
  },
  {
    id: 'cat-ingenuity',
    name: 'Ingenuity',
    baseType: 'Utility Belt',
    slot: 'Belt',
    rarity: 'Unique',
    tags: ['Belt', 'Ring Scaling', 'Endgame'],
    rawText: `Item Class: Belts
Rarity: Unique
Ingenuity
Utility Belt
--------
Item Level: 82
--------
+24 to Charm Slots (implicit)
--------
72% increased Bonuses gained from Equipped Rings`,
  },
  {
    id: 'cat-rare-dyad-crossbow',
    name: 'Endgame Phys/Elem Crossbow (Template)',
    baseType: 'Dyad Crossbow',
    slot: 'Weapon 1',
    rarity: 'Rare',
    tags: ['Crossbow', 'Mercenary', 'DPS'],
    rawText: `Item Class: Crossbows
Rarity: Rare
Apocalypse Bolt
Dyad Crossbow
--------
Physical Damage: 98-215 (augmented)
Elemental Damage: 36-74 (augmented)
Critical Hit Chance: 7.20%
Attacks per Second: 1.72 (augmented)
--------
Item Level: 82
--------
145% increased Physical Damage
Adds 36 to 74 Lightning Damage
18% increased Attack Speed
+35% to Critical Damage Bonus`,
  },
  {
    id: 'cat-rare-wand',
    name: 'Endgame Spell Wand (Template)',
    baseType: 'Attuned Wand',
    slot: 'Weapon 1',
    rarity: 'Rare',
    tags: ['Wand', 'Spell', 'Sorceress', 'Witch'],
    rawText: `Item Class: Wands
Rarity: Rare
Tempest Spire
Attuned Wand
--------
Item Level: 82
--------
88% increased Spell Damage
+64 to Maximum Mana
22% increased Cast Speed
16% increased Critical Hit Chance`,
  },
  {
    id: 'cat-rare-sceptre',
    name: 'Spirit Sceptre (Template)',
    baseType: 'Omen Sceptre',
    slot: 'Weapon 2',
    rarity: 'Rare',
    tags: ['Sceptre', 'Spirit', 'Minion', 'Aura'],
    rawText: `Item Class: Sceptres
Rarity: Rare
Beacon of Command
Omen Sceptre
--------
Spirit: 162 (augmented)
--------
Item Level: 81
--------
62% increased Spirit
+28% to Fire Resistance
+24 to Intelligence`,
  },
  {
    id: 'cat-rare-body-es',
    name: 'High ES + Life Body Armour (Template)',
    baseType: 'Hexer Robe',
    slot: 'Body Armour',
    rarity: 'Rare',
    tags: ['Energy Shield', 'Life', 'Resistances'],
    rawText: `Item Class: Body Armours
Rarity: Rare
Astral Shroud
Hexer Robe
--------
Energy Shield: 540 (augmented)
--------
Item Level: 82
--------
+132 to Maximum Life
+44% to Fire Resistance
+41% to Cold Resistance
+32 to Spirit`,
  },
  {
    id: 'cat-rare-boots',
    name: '35% MS + Tri-Res Boots (Template)',
    baseType: 'Dragonscale Boots',
    slot: 'Boots',
    rarity: 'Rare',
    tags: ['Movement Speed', 'Life', 'Resistances'],
    rawText: `Item Class: Boots
Rarity: Rare
Windstrider Treads
Dragonscale Boots
--------
Armour: 185 (augmented)
Evasion Rating: 185 (augmented)
--------
Item Level: 81
--------
35% increased Movement Speed
+92 to Maximum Life
+38% to Fire Resistance
+34% to Lightning Resistance`,
  },
  {
    id: 'cat-rare-ring',
    name: 'Tri-Res + Life Ring (Template)',
    baseType: 'Prismatic Ring',
    slot: 'Ring 1',
    rarity: 'Rare',
    tags: ['Ring', 'Life', 'Resistances'],
    rawText: `Item Class: Rings
Rarity: Rare
Gale Band
Prismatic Ring
--------
+12% to all Elemental Resistances (implicit)
--------
Item Level: 80
--------
+82 to Maximum Life
+36% to Cold Resistance
+33% to Lightning Resistance
+21% to Chaos Resistance`,
  },
];
