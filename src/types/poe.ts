export type AppTheme = 'dark' | 'light';

export type ItemRarity = 'Normal' | 'Magic' | 'Rare' | 'Unique' | 'Currency' | 'Gem';

import type { AttributeChoice } from '../lib/skillTree';

export type EquipSlot =
  | 'Weapon 1'
  | 'Weapon 2'
  | 'Helmet'
  | 'Body Armour'
  | 'Gloves'
  | 'Boots'
  | 'Amulet'
  | 'Ring 1'
  | 'Ring 2'
  | 'Belt';

export const EQUIP_SLOTS: EquipSlot[] = [
  'Weapon 1',
  'Weapon 2',
  'Helmet',
  'Body Armour',
  'Gloves',
  'Boots',
  'Amulet',
  'Ring 1',
  'Ring 2',
  'Belt',
];

export interface ItemMod {
  text: string;
  type: 'implicit' | 'explicit' | 'rune' | 'enchant';
}

export interface ItemDefenseStats {
  armour: number;
  evasion: number;
  energyShield: number;
  blockChance: number;
}

export interface ItemWeaponStats {
  physMin: number;
  physMax: number;
  elemMin: number;
  elemMax: number;
  chaosMin: number;
  chaosMax: number;
  attacksPerSecond: number;
  critChance: number;
  physDps: number;
  elemDps: number;
  totalDps: number;
}

export interface ParsedItem {
  id: string;
  name: string;
  baseType: string;
  itemClass: string;
  slot: EquipSlot | null;
  rarity: ItemRarity;
  itemLevel?: number;
  spirit: number;
  defenses: ItemDefenseStats;
  weapon?: ItemWeaponStats;
  mods: ItemMod[];
  corrupted: boolean;
  rawText: string;
}

export interface SkillGem {
  name: string;
  skillId?: string;
  isSupport: boolean;
  level?: number;
  quality?: number;
  enabled: boolean;
  socketIndex?: number;
  description?: string;
  tags?: string[];
  cost?: string;
}

export interface SkillGroup {
  id: string;
  slotIndex: number;
  label?: string;
  slot?: string;
  activeGem: SkillGem | null;
  supports: SkillGem[];
  isMainSkill?: boolean;
  enabled: boolean;
}

export interface SkillSummary {
  mainSkill: string;
  supportCount: number;
  supports: string[];
}

export interface CharacterBuild {
  name: string;
  className: string;
  ascendancy: string;
  level: number;
  source: 'pob2' | 'ggg-oauth' | 'sample';
  baseLife: number;
  baseMana: number;
  baseSpirit: number;
  passiveNodeCount?: number;
  passiveNodes?: number[];
  attributeChoices?: Record<string, AttributeChoice>;
  mainSkill?: SkillSummary;
  skills?: SkillGroup[];
  equipment: Partial<Record<EquipSlot, ParsedItem>>;
}

export interface AggregatedStats {
  life: number;
  mana: number;
  energyShield: number;
  armour: number;
  evasion: number;
  accuracy: number;
  ehp: number;
  spirit: number;
  fireRes: number;
  coldRes: number;
  lightningRes: number;
  chaosRes: number;
  strength: number;
  dexterity: number;
  intelligence: number;
  increasedSpellDamage: number;
  increasedElementalDamage: number;
  increasedPhysicalDamage: number;
  increasedFireDamage: number;
  increasedColdDamage: number;
  increasedLightningDamage: number;
  increasedChaosDamage: number;
  increasedProjectileDamage: number;
  increasedAreaDamage: number;
  increasedMeleeDamage: number;
  attackSpeedPct: number;
  castSpeedPct: number;
  critChancePct: number;
  critDamageBonusPct: number;
  addedAttackFlatDamage: number;
  addedSpellFlatDamage: number;
  weaponDps: number;
  physDps: number;
  elemDps: number;
}

export interface StatDelta {
  key: keyof AggregatedStats;
  label: string;
  before: number;
  after: number;
  diff: number;
  unit?: string;
}

export const POE2_CLASS_ASCENDANCIES: Record<string, string[]> = {
  Warrior: ['None', 'Titan', 'Warbringer', 'Smith of Kitava'],
  Mercenary: ['None', 'Witchhunter', 'Gemling Legionnaire', 'Tactician'],
  Ranger: ['None', 'Deadeye', 'Pathfinder'],
  Huntress: ['None', 'Amazon', 'Ritualist'],
  Monk: ['None', 'Invoker', 'Acolyte of Chayula'],
  Witch: ['None', 'Infernalist', 'Blood Mage', 'Lich'],
  Sorceress: ['None', 'Stormweaver', 'Chronomancer'],
};

export interface SavedItemSet {
  id: string;
  name: string;
  savedAt: number;
  buildName: string;
  className?: string;
  ascendancy?: string;
  level?: number;
  passiveNodes?: number[];
  attributeChoices?: Record<string, AttributeChoice>;
  items: Partial<Record<EquipSlot, ParsedItem>>;
  statsSnapshot: AggregatedStats;
}
