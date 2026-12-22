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

export type EnemyBossTier = 'None' | 'Boss' | 'Pinnacle' | 'Uber';

export interface BuildConfig {
  /** Resistance penalty from campaign/endgame (0 to -60). Undefined/0 = raw unpenalized display. */
  resistancePenalty?: number;
  enemyIsBoss?: EnemyBossTier;
  enemyLevel?: number;
  enemyFireResist?: number;
  enemyColdResist?: number;
  enemyLightningResist?: number;
  enemyChaosResist?: number;
  buffOnslaught?: boolean;
  buffArcaneSurge?: boolean;
  tailwindStacks?: number;
  conditionEnemyShocked?: boolean;
  conditionShockEffect?: number;
  enemyFireExposure?: boolean;
  enemyColdExposure?: boolean;
  enemyLightningExposure?: boolean;
  customMods?: string[];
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
  config?: BuildConfig;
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
  increasedDotDamage: number;
  increasedMinionDamage: number;
  increasedTotemDamage: number;
  attackSpeedPct: number;
  castSpeedPct: number;
  critChancePct: number;
  critDamageBonusPct: number;
  addedAttackFlatDamage: number;
  addedSpellFlatDamage: number;
  gainAsExtraFirePct: number;
  gainAsExtraColdPct: number;
  gainAsExtraLightningPct: number;
  gainAsExtraChaosPct: number;
  gemLevelBonusAll: number;
  gemLevelBonusSpell: number;
  gemLevelBonusAttack: number;
  gemLevelBonusFire: number;
  gemLevelBonusCold: number;
  gemLevelBonusLightning: number;
  gemLevelBonusChaos: number;
  gemLevelBonusPhysical: number;
  gemLevelBonusMinion: number;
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
  Huntress: ['None', 'Amazon', 'Spirit Walker', 'Ritualist'],
  Monk: ['None', 'Invoker', 'Acolyte of Chayula', 'Martial Artist'],
  Witch: ['None', 'Infernalist', 'Blood Mage', 'Lich', 'Abyssal Lich'],
  Sorceress: ['None', 'Stormweaver', 'Chronomancer', 'Disciple of Varashta'],
  Druid: ['None', 'Oracle', 'Shaman'],
};

/**
 * Resolves a raw PoE 2 class or ascendancy name (e.g. from GGG OAuth API)
 * into its base `className` and `ascendancy`.
 */
export function resolveClassAndAscendancy(rawClass: string): {
  className: string;
  ascendancy: string;
} {
  const trimmed = rawClass.trim();
  if (!trimmed) return { className: 'Witch', ascendancy: 'None' };
  const lower = trimmed.toLowerCase();

  for (const [baseClass, ascendancies] of Object.entries(POE2_CLASS_ASCENDANCIES)) {
    if (baseClass.toLowerCase() === lower) {
      return { className: baseClass, ascendancy: 'None' };
    }
    const matchedAsc = ascendancies.find(
      (asc) => asc !== 'None' && asc.toLowerCase() === lower
    );
    if (matchedAsc) {
      return { className: baseClass, ascendancy: matchedAsc };
    }
  }

  return { className: trimmed, ascendancy: 'None' };
}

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
