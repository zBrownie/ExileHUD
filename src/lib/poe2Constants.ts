import type { EnemyBossTier } from '../types/poe';

/**
 * Authentic Path of Exile 2 constants and level-scaled monster tables
 * extracted from PathOfBuildingCommunity/PathOfBuilding-PoE2 (Data/Misc.lua, Modules/Data.lua).
 */

export const POE2_CONSTANTS = {
  armourRatio: 10,
  maxPhysDrPct: 90,
  maxEvadeChancePct: 95,
  minHitChancePct: 5,
  baseBlockCapPct: 50,
  maxBlockCapPct: 90,
  baseMaxAllResistPct: 75,
  maxResistCapPct: 90,
  baseCritDamageBonusPct: 100,
  baseShockMagnitudePct: 20,
  exposureBasePct: 20,
  bossCurseExposureMorePct: -50,
  onslaughtSpeedPct: 20,
  arcaneSurgeCastSpeedPct: 15,
  tailwindSpeedPerStackPct: 2,
  tailwindEvasionPerStackPct: 10,
  tailwindMaxStacks: 10,
  normalEnemyDamageMult: 1.5 / 4.4,
  stdBossDamageMult: (1.5 * 4) / 4.4,
  pinnacleBossDamageMult: (1.5 * 8) / 4.4,
  uberBossDamageMult: (1.5 * 10) / 4.25,
  pinnacleBossPenPct: 3,
} as const;

// DefaultMonsterStats.dat (Levels 1..100)
export const MONSTER_EVASION_TABLE: readonly number[] = [
  24, 30, 36, 43, 49, 56, 63, 70, 77, 84,
  91, 98, 105, 113, 120, 128, 136, 144, 152, 160,
  168, 176, 185, 193, 202, 211, 220, 229, 238, 247,
  257, 266, 276, 286, 296, 306, 316, 326, 337, 347,
  358, 369, 380, 391, 403, 414, 426, 438, 449, 462,
  474, 486, 499, 511, 524, 537, 551, 564, 578, 591,
  605, 619, 634, 648, 663, 677, 692, 708, 723, 738,
  754, 770, 786, 803, 819, 836, 853, 870, 887, 905,
  923, 941, 959, 977, 996, 1015, 1034, 1053, 1073, 1093,
  1113, 1133, 1154, 1174, 1195, 1217, 1238, 1260, 1282, 1304,
];

export const MONSTER_ACCURACY_TABLE: readonly number[] = [
  32, 35, 39, 43, 48, 52, 57, 62, 67, 72,
  78, 84, 90, 96, 103, 110, 117, 124, 132, 140,
  149, 158, 167, 176, 186, 196, 207, 218, 230, 242,
  254, 267, 281, 295, 309, 325, 340, 356, 373, 391,
  409, 428, 447, 468, 489, 511, 533, 557, 581, 606,
  632, 659, 688, 717, 747, 778, 810, 844, 878, 914,
  951, 990, 1030, 1071, 1114, 1158, 1204, 1251, 1300, 1351,
  1403, 1457, 1514, 1572, 1632, 1694, 1758, 1824, 1893, 1964,
  2038, 2114, 2192, 2273, 2357, 2444, 2534, 2626, 2722, 2821,
  2923, 3029, 3138, 3251, 3368, 3488, 3613, 3741, 3874, 4011,
];

export const MONSTER_DAMAGE_TABLE: readonly number[] = [
  9.16, 10.26, 11.39, 12.57, 13.78, 15.03, 16.32, 17.65, 19.02, 20.44,
  21.9, 23.41, 24.97, 26.57, 28.23, 29.93, 31.69, 33.5, 35.37, 37.29,
  39.27, 41.31, 43.41, 45.57, 47.8, 50.09, 52.45, 54.88, 57.37, 59.94,
  62.59, 65.31, 68.1, 70.98, 73.94, 76.98, 80.11, 83.32, 86.63, 90.02,
  93.51, 97.1, 100.79, 104.57, 108.46, 112.46, 116.57, 120.78, 125.12, 129.56,
  134.13, 138.82, 143.64, 148.58, 153.66, 158.87, 164.21, 169.7, 175.34, 181.12,
  187.05, 193.14, 199.38, 205.79, 212.36, 219.11, 226.03, 233.12, 240.4, 247.86,
  255.52, 263.37, 271.42, 279.68, 288.14, 296.82, 305.72, 314.84, 324.19, 333.78,
  343.6, 353.67, 364.0, 374.58, 385.42, 396.53, 407.92, 419.58, 431.54, 443.79,
  456.34, 469.2, 482.38, 495.87, 509.7, 523.86, 538.37, 553.23, 568.46, 584.05,
];

export const MONSTER_ARMOUR_TABLE: readonly number[] = [
  3, 6, 8, 10, 13, 16, 19, 22, 26, 30,
  34, 39, 43, 49, 54, 60, 67, 73, 81, 89,
  97, 106, 116, 126, 137, 149, 161, 174, 189, 204,
  220, 237, 255, 274, 295, 317, 340, 364, 391, 418,
  448, 479, 512, 547, 585, 624, 666, 711, 758, 808,
  861, 917, 976, 1039, 1105, 1176, 1250, 1329, 1412, 1500,
  1594, 1692, 1796, 1906, 2023, 2146, 2276, 2413, 2558, 2712,
  2874, 3044, 3225, 3416, 3617, 3829, 4053, 4290, 4540, 4803,
  5081, 5375, 5684, 6011, 6355, 6718, 7101, 7505, 7930, 8379,
  8852, 9351, 9877, 10431, 11015, 11630, 12279, 12962, 13682, 14441,
];

function lookupByLevel(table: readonly number[], level: number): number {
  const idx = Math.max(0, Math.min(table.length - 1, Math.round(level) - 1));
  return table[idx];
}

export function getMonsterEvasion(level: number): number {
  return lookupByLevel(MONSTER_EVASION_TABLE, level);
}

export function getMonsterAccuracy(level: number): number {
  return lookupByLevel(MONSTER_ACCURACY_TABLE, level);
}

export function getMonsterDamage(level: number): number {
  return lookupByLevel(MONSTER_DAMAGE_TABLE, level);
}

export function getMonsterArmour(level: number): number {
  return lookupByLevel(MONSTER_ARMOUR_TABLE, level);
}

export interface EnemyPresetDefaults {
  level: number;
  eleResist: number;
  chaosResist: number;
  exposureEffectMult: number;
  damageMult: number;
  elePenPct: number;
  isBoss: boolean;
}

/**
 * Resolves PoB2's default enemy parameters for a given boss tier and player level.
 */
export function resolveEnemyPreset(
  bossTier: EnemyBossTier | undefined,
  playerLevel: number,
  explicitEnemyLevel?: number
): EnemyPresetDefaults {
  const tier = bossTier ?? 'None';
  const clampedPlayer = Math.max(1, Math.min(100, Math.round(playerLevel || 1)));

  if (tier === 'Pinnacle' || tier === 'Uber') {
    const level = Math.max(82, explicitEnemyLevel ?? 82);
    return {
      level,
      eleResist: 50,
      chaosResist: 0,
      exposureEffectMult: 0.5, // Bosses have 50% less Exposure & Curse effect
      damageMult:
        tier === 'Uber'
          ? POE2_CONSTANTS.uberBossDamageMult
          : POE2_CONSTANTS.pinnacleBossDamageMult,
      elePenPct: POE2_CONSTANTS.pinnacleBossPenPct,
      isBoss: true,
    };
  }

  if (tier === 'Boss') {
    return {
      level: explicitEnemyLevel ?? clampedPlayer,
      eleResist: 30,
      chaosResist: 0,
      exposureEffectMult: 0.5,
      damageMult: POE2_CONSTANTS.stdBossDamageMult,
      elePenPct: 0,
      isBoss: true,
    };
  }

  return {
    level: explicitEnemyLevel ?? clampedPlayer,
    eleResist: 0,
    chaosResist: 0,
    exposureEffectMult: 1,
    damageMult: POE2_CONSTANTS.normalEnemyDamageMult,
    elePenPct: 0,
    isBoss: false,
  };
}
