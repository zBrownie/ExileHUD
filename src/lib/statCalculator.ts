import {
  AggregatedStats,
  CharacterBuild,
  EnemyBossTier,
  EquipSlot,
  ParsedItem,
  StatDelta,
} from '../types/poe';
import {
  POE2_CONSTANTS,
  getMonsterAccuracy,
  getMonsterDamage,
  resolveEnemyPreset,
} from './poe2Constants';
import {
  SkillTreeData,
  findClassIndex,
  formatSkillStat,
  getGenericAttributeAmount,
  isGenericAttributeNode,
  resolveNodeForClass,
} from './skillTree';

const STAT_LABELS: Record<keyof AggregatedStats, { label: string; unit?: string }> = {
  life: { label: 'Maximum Life' },
  mana: { label: 'Maximum Mana' },
  energyShield: { label: 'Energy Shield' },
  armour: { label: 'Armour' },
  evasion: { label: 'Evasion Rating' },
  accuracy: { label: 'Accuracy Rating' },
  ehp: { label: 'Estimated EHP' },
  spirit: { label: 'Spirit' },
  fireRes: { label: 'Fire Resistance', unit: '%' },
  coldRes: { label: 'Cold Resistance', unit: '%' },
  lightningRes: { label: 'Lightning Resistance', unit: '%' },
  chaosRes: { label: 'Chaos Resistance', unit: '%' },
  strength: { label: 'Strength' },
  dexterity: { label: 'Dexterity' },
  intelligence: { label: 'Intelligence' },
  increasedSpellDamage: { label: 'Spell Damage', unit: '%' },
  increasedElementalDamage: { label: 'Elemental Damage', unit: '%' },
  increasedPhysicalDamage: { label: 'Physical Damage', unit: '%' },
  increasedFireDamage: { label: 'Fire Damage', unit: '%' },
  increasedColdDamage: { label: 'Cold Damage', unit: '%' },
  increasedLightningDamage: { label: 'Lightning Damage', unit: '%' },
  increasedChaosDamage: { label: 'Chaos Damage', unit: '%' },
  increasedProjectileDamage: { label: 'Projectile Damage', unit: '%' },
  increasedAreaDamage: { label: 'Area Damage', unit: '%' },
  increasedMeleeDamage: { label: 'Melee Damage', unit: '%' },
  increasedDotDamage: { label: 'Damage over Time', unit: '%' },
  increasedMinionDamage: { label: 'Minion Damage', unit: '%' },
  increasedTotemDamage: { label: 'Totem Damage', unit: '%' },
  attackSpeedPct: { label: 'Attack Speed', unit: '%' },
  castSpeedPct: { label: 'Cast Speed', unit: '%' },
  critChancePct: { label: 'Crit Chance', unit: '%' },
  critDamageBonusPct: { label: 'Crit Damage Bonus', unit: '%' },
  addedAttackFlatDamage: { label: 'Added Attack Damage' },
  addedSpellFlatDamage: { label: 'Added Spell Damage' },
  gainAsExtraFirePct: { label: 'Gain as Extra Fire', unit: '%' },
  gainAsExtraColdPct: { label: 'Gain as Extra Cold', unit: '%' },
  gainAsExtraLightningPct: { label: 'Gain as Extra Lightning', unit: '%' },
  gainAsExtraChaosPct: { label: 'Gain as Extra Chaos', unit: '%' },
  gemLevelBonusAll: { label: 'All Skill Gem Levels' },
  gemLevelBonusSpell: { label: 'Spell Skill Levels' },
  gemLevelBonusAttack: { label: 'Attack Skill Levels' },
  gemLevelBonusFire: { label: 'Fire Skill Levels' },
  gemLevelBonusCold: { label: 'Cold Skill Levels' },
  gemLevelBonusLightning: { label: 'Lightning Skill Levels' },
  gemLevelBonusChaos: { label: 'Chaos Skill Levels' },
  gemLevelBonusPhysical: { label: 'Physical Skill Levels' },
  gemLevelBonusMinion: { label: 'Minion Skill Levels' },
  weaponDps: { label: 'Weapon DPS' },
  physDps: { label: 'Physical DPS' },
  elemDps: { label: 'Elemental DPS' },
};

function createEmptyStats(): AggregatedStats {
  return {
    life: 0,
    mana: 0,
    energyShield: 0,
    armour: 0,
    evasion: 0,
    accuracy: 0,
    ehp: 0,
    spirit: 0,
    fireRes: 0,
    coldRes: 0,
    lightningRes: 0,
    chaosRes: 0,
    strength: 0,
    dexterity: 0,
    intelligence: 0,
    increasedSpellDamage: 0,
    increasedElementalDamage: 0,
    increasedPhysicalDamage: 0,
    increasedFireDamage: 0,
    increasedColdDamage: 0,
    increasedLightningDamage: 0,
    increasedChaosDamage: 0,
    increasedProjectileDamage: 0,
    increasedAreaDamage: 0,
    increasedMeleeDamage: 0,
    increasedDotDamage: 0,
    increasedMinionDamage: 0,
    increasedTotemDamage: 0,
    attackSpeedPct: 0,
    castSpeedPct: 0,
    critChancePct: 0,
    critDamageBonusPct: 0,
    addedAttackFlatDamage: 0,
    addedSpellFlatDamage: 0,
    gainAsExtraFirePct: 0,
    gainAsExtraColdPct: 0,
    gainAsExtraLightningPct: 0,
    gainAsExtraChaosPct: 0,
    gemLevelBonusAll: 0,
    gemLevelBonusSpell: 0,
    gemLevelBonusAttack: 0,
    gemLevelBonusFire: 0,
    gemLevelBonusCold: 0,
    gemLevelBonusLightning: 0,
    gemLevelBonusChaos: 0,
    gemLevelBonusPhysical: 0,
    gemLevelBonusMinion: 0,
    weaponDps: 0,
    physDps: 0,
    elemDps: 0,
  };
}

/**
 * Parses PoE 2 "+X to Level of ... Skills", "Gain X% of Damage as Extra ...",
 * and DoT / Minion / Totem damage modifiers shared between items and passives.
 */
function extractExtendedDamageMods(lower: string, val: number, stats: AggregatedStats): boolean {
  if (/to level of all (?:skill gems|skills)\b/i.test(lower)) {
    stats.gemLevelBonusAll += val;
    return true;
  }
  if (/to level of all spell skills\b/i.test(lower)) {
    stats.gemLevelBonusSpell += val;
    return true;
  }
  if (/to level of all attack skills\b/i.test(lower)) {
    stats.gemLevelBonusAttack += val;
    return true;
  }
  if (/to level of all fire skills\b/i.test(lower)) {
    stats.gemLevelBonusFire += val;
    return true;
  }
  if (/to level of all cold skills\b/i.test(lower)) {
    stats.gemLevelBonusCold += val;
    return true;
  }
  if (/to level of all lightning skills\b/i.test(lower)) {
    stats.gemLevelBonusLightning += val;
    return true;
  }
  if (/to level of all chaos skills\b/i.test(lower)) {
    stats.gemLevelBonusChaos += val;
    return true;
  }
  if (/to level of all physical skills\b/i.test(lower)) {
    stats.gemLevelBonusPhysical += val;
    return true;
  }
  if (/to level of all minion skills\b/i.test(lower)) {
    stats.gemLevelBonusMinion += val;
    return true;
  }

  const extraMatch = lower.match(/gain\s+\d+(?:\.\d+)?%\s+of\s+.*damage\s+as\s+extra\s+(fire|cold|lightning|chaos)\s+damage/i);
  if (extraMatch) {
    const elem = extraMatch[1].toLowerCase();
    if (elem === 'fire') stats.gainAsExtraFirePct += val;
    else if (elem === 'cold') stats.gainAsExtraColdPct += val;
    else if (elem === 'lightning') stats.gainAsExtraLightningPct += val;
    else if (elem === 'chaos') stats.gainAsExtraChaosPct += val;
    return true;
  }

  if (/damage over time\b/i.test(lower) && /increased|reduced/i.test(lower)) {
    stats.increasedDotDamage += /reduced/i.test(lower) ? -val : val;
    return true;
  }
  if (/(?:minions? deal|increased minion) .*damage\b|\bincreased minion damage\b/i.test(lower)) {
    stats.increasedMinionDamage += /reduced/i.test(lower) ? -val : val;
    return true;
  }
  if (/\btotem damage\b/i.test(lower) && /increased|reduced/i.test(lower)) {
    stats.increasedTotemDamage += /reduced/i.test(lower) ? -val : val;
    return true;
  }

  return false;
}

function extractModNumbers(modText: string, stats: AggregatedStats, isWeapon = false): void {
  const numMatch = modText.match(/([+-]?\d+(?:\.\d+)?)/);
  if (!numMatch) return;
  const val = Number(numMatch[1]);
  const lower = modText.toLowerCase();

  if (extractExtendedDamageMods(lower, val, stats)) return;

  if (/\+\d+ to maximum life/i.test(lower)) {
    stats.life += val;
  } else if (/\+\d+ to maximum mana/i.test(lower)) {
    stats.mana += val;
  } else if (/\+\d+ to maximum energy shield/i.test(lower)) {
    stats.energyShield += val;
  } else if (/\+\d+ to accuracy rating/i.test(lower) && (!isWeapon || /global/i.test(lower))) {
    stats.accuracy += val;
  } else if (/\+\d+ to spirit/i.test(lower)) {
    stats.spirit += val;
  } else if (/to fire resistance/i.test(lower)) {
    stats.fireRes += val;
  } else if (/to cold resistance/i.test(lower)) {
    stats.coldRes += val;
  } else if (/to lightning resistance/i.test(lower)) {
    stats.lightningRes += val;
  } else if (/to chaos resistance/i.test(lower)) {
    stats.chaosRes += val;
  } else if (/to all elemental resistances/i.test(lower)) {
    stats.fireRes += val;
    stats.coldRes += val;
    stats.lightningRes += val;
  } else if (/to strength/i.test(lower)) {
    stats.strength += val;
  } else if (/to dexterity/i.test(lower)) {
    stats.dexterity += val;
  } else if (/to intelligence/i.test(lower)) {
    stats.intelligence += val;
  } else if (/to all attributes/i.test(lower)) {
    stats.strength += val;
    stats.dexterity += val;
    stats.intelligence += val;
  } else if (/increased spell damage/i.test(lower)) {
    stats.increasedSpellDamage += val;
  } else if (/increased elemental damage/i.test(lower)) {
    stats.increasedElementalDamage += val;
  } else if (/increased physical damage/i.test(lower) && !/local/i.test(lower)) {
    stats.increasedPhysicalDamage += val;
  } else if (/increased fire damage/i.test(lower)) {
    stats.increasedFireDamage += val;
  } else if (/increased cold damage/i.test(lower)) {
    stats.increasedColdDamage += val;
  } else if (/increased lightning damage/i.test(lower)) {
    stats.increasedLightningDamage += val;
  } else if (/increased chaos damage/i.test(lower)) {
    stats.increasedChaosDamage += val;
  } else if (/increased projectile damage/i.test(lower)) {
    stats.increasedProjectileDamage += val;
  } else if (/increased area damage/i.test(lower)) {
    stats.increasedAreaDamage += val;
  } else if (/increased melee damage/i.test(lower)) {
    stats.increasedMeleeDamage += val;
  } else if (/increased attack speed/i.test(lower) && (!isWeapon || /global/i.test(lower))) {
    stats.attackSpeedPct += val;
  } else if (/increased cast speed/i.test(lower)) {
    stats.castSpeedPct += val;
  } else if (/increased critical hit chance/i.test(lower) && (!isWeapon || /global/i.test(lower))) {
    stats.critChancePct += val;
  } else if (/to critical damage bonus|increased critical damage bonus/i.test(lower)) {
    stats.critDamageBonusPct += val;
  } else {
    const addsMatch = lower.match(/adds\s+(\d+)\s+to\s+(\d+)\s+(?:physical|fire|cold|lightning|chaos)\s+damage\s+to\s+(attacks|spells)/i);
    if (addsMatch) {
      const avg = (Number(addsMatch[1]) + Number(addsMatch[2])) / 2;
      if (addsMatch[3] === 'attacks' && !isWeapon) {
        stats.addedAttackFlatDamage += avg;
      } else if (addsMatch[3] === 'spells') {
        stats.addedSpellFlatDamage += avg;
      }
    }
  }
}

const itemStatsCache = new WeakMap<ParsedItem, AggregatedStats>();

export function extractItemStats(item: ParsedItem): AggregatedStats {
  const cached = itemStatsCache.get(item);
  if (cached) return cached;

  const stats = createEmptyStats();

  stats.armour += item.defenses.armour;
  stats.evasion += item.defenses.evasion;
  stats.energyShield += item.defenses.energyShield;
  stats.spirit += item.spirit;

  if (item.weapon) {
    stats.weaponDps += item.weapon.totalDps;
    stats.physDps += item.weapon.physDps;
    stats.elemDps += item.weapon.elemDps;
  }

  const isWeapon = Boolean(item.weapon);
  for (const mod of item.mods) {
    extractModNumbers(mod.text, stats, isWeapon);
  }

  itemStatsCache.set(item, stats);
  return stats;
}

interface IncreasedStatModifiers {
  lifePct: number;
  manaPct: number;
  energyShieldPct: number;
  armourPct: number;
  evasionPct: number;
  accuracyPct: number;
  strengthPct: number;
  dexterityPct: number;
  intelligencePct: number;
}

function createEmptyIncreasedModifiers(): IncreasedStatModifiers {
  return {
    lifePct: 0,
    manaPct: 0,
    energyShieldPct: 0,
    armourPct: 0,
    evasionPct: 0,
    accuracyPct: 0,
    strengthPct: 0,
    dexterityPct: 0,
    intelligencePct: 0,
  };
}

interface GrantedAttributeFlags {
  str?: boolean;
  dex?: boolean;
  int?: boolean;
}

const PASSIVE_IGNORE_RE =
  /\b(minion|minions|offering|offerings|totem|totems|ally|allies|enemy|enemies|flask|regeneration|recovery|recharge|cost|leech|recoup|break|from equipped|while|if you|recently|when on|on kill|per \d+|requirement)\b/i;

function extractPassiveStatLine(
  statLine: string,
  flatStats: AggregatedStats,
  incMods: IncreasedStatModifiers,
  grantedFlags?: GrantedAttributeFlags
): void {
  if (!statLine) return;

  const numMatch = statLine.match(/([+-]?\d+(?:\.\d+)?)/);
  if (!numMatch) return;
  const val = Number(numMatch[1]);
  if (!Number.isFinite(val)) return;

  const lower = statLine.toLowerCase();
  if (
    !/\b(while|if you|recently|when on|on kill|per \d+|requirement)\b/i.test(lower) &&
    extractExtendedDamageMods(lower, val, flatStats)
  ) {
    return;
  }

  if (PASSIVE_IGNORE_RE.test(statLine)) return;
  const isReduced = /\breduced\b/i.test(lower);
  const signedVal = isReduced ? -val : val;

  // Percentage increased / reduced modifiers
  if (/%?\s*(?:increased|reduced)\b/i.test(lower)) {
    let matchedMaxEs = false;
    if (/maximum life,\s*mana and energy shield\b/i.test(lower)) {
      incMods.lifePct += signedVal;
      incMods.manaPct += signedVal;
      incMods.energyShieldPct += signedVal;
      matchedMaxEs = true;
    } else {
      if (/\bmaximum life\b/i.test(lower)) incMods.lifePct += signedVal;
      if (/\bmaximum mana\b/i.test(lower)) incMods.manaPct += signedVal;
      if (/\bmaximum energy shield\b/i.test(lower)) {
        incMods.energyShieldPct += signedVal;
        matchedMaxEs = true;
      }
    }

    if (/\barmour\b/i.test(lower)) incMods.armourPct += signedVal;
    if (/\bevasion(?:\s+rating)?\b/i.test(lower)) incMods.evasionPct += signedVal;
    if (/\baccuracy(?:\s+rating)?\b/i.test(lower)) incMods.accuracyPct += signedVal;
    if (!matchedMaxEs && /\benergy shield\b/i.test(lower)) {
      incMods.energyShieldPct += signedVal;
    }

    if (/\battributes\b/i.test(lower)) {
      incMods.strengthPct += signedVal;
      incMods.dexterityPct += signedVal;
      incMods.intelligencePct += signedVal;
    } else {
      if (/\bstrength\b/i.test(lower)) incMods.strengthPct += signedVal;
      if (/\bdexterity\b/i.test(lower)) incMods.dexterityPct += signedVal;
      if (/\bintelligence\b/i.test(lower)) incMods.intelligencePct += signedVal;
    }

    if (/attack and cast speed\b/i.test(lower)) {
      flatStats.attackSpeedPct += signedVal;
      flatStats.castSpeedPct += signedVal;
    } else {
      if (/attack speed\b/i.test(lower)) flatStats.attackSpeedPct += signedVal;
      if (/cast speed\b/i.test(lower)) flatStats.castSpeedPct += signedVal;
    }

    if (/spell damage\b/i.test(lower)) flatStats.increasedSpellDamage += signedVal;
    if (/elemental damage\b/i.test(lower)) flatStats.increasedElementalDamage += signedVal;
    if (/physical damage\b/i.test(lower)) flatStats.increasedPhysicalDamage += signedVal;
    if (/fire damage\b/i.test(lower)) flatStats.increasedFireDamage += signedVal;
    if (/cold damage\b/i.test(lower)) flatStats.increasedColdDamage += signedVal;
    if (/lightning damage\b/i.test(lower)) flatStats.increasedLightningDamage += signedVal;
    if (/chaos damage\b/i.test(lower)) flatStats.increasedChaosDamage += signedVal;
    if (/projectile damage\b/i.test(lower)) flatStats.increasedProjectileDamage += signedVal;
    if (/area damage\b/i.test(lower)) flatStats.increasedAreaDamage += signedVal;
    if (/melee damage\b/i.test(lower)) flatStats.increasedMeleeDamage += signedVal;
    if (/critical hit chance\b/i.test(lower)) flatStats.critChancePct += signedVal;
    if (/critical damage bonus\b/i.test(lower)) flatStats.critDamageBonusPct += signedVal;
    return;
  }

  // Flat modifiers
  if (/\+\d+(?:\.\d+)?\s+to maximum life\b/i.test(lower)) {
    flatStats.life += val;
  } else if (/\+\d+(?:\.\d+)?\s+to maximum mana\b/i.test(lower)) {
    flatStats.mana += val;
  } else if (/\+\d+(?:\.\d+)?\s+to maximum energy shield\b/i.test(lower)) {
    flatStats.energyShield += val;
  } else if (/\+\d+(?:\.\d+)?\s+to spirit\b/i.test(lower)) {
    flatStats.spirit += val;
  } else if (/\+\d+(?:\.\d+)?\s+to armour\b/i.test(lower)) {
    flatStats.armour += val;
  } else if (/\+\d+(?:\.\d+)?\s+to evasion rating\b/i.test(lower)) {
    flatStats.evasion += val;
  } else if (/\+\d+(?:\.\d+)?\s+to accuracy rating\b/i.test(lower)) {
    flatStats.accuracy += val;
  } else if (/to all elemental resistances\b/i.test(lower)) {
    flatStats.fireRes += val;
    flatStats.coldRes += val;
    flatStats.lightningRes += val;
  } else if (/to fire resistance\b/i.test(lower)) {
    flatStats.fireRes += val;
  } else if (/to cold resistance\b/i.test(lower)) {
    flatStats.coldRes += val;
  } else if (/to lightning resistance\b/i.test(lower)) {
    flatStats.lightningRes += val;
  } else if (/to chaos resistance\b/i.test(lower)) {
    flatStats.chaosRes += val;
  } else if (/to all attributes\b/i.test(lower)) {
    if (!grantedFlags?.str) flatStats.strength += val;
    if (!grantedFlags?.dex) flatStats.dexterity += val;
    if (!grantedFlags?.int) flatStats.intelligence += val;
  } else if (/\+\d+(?:\.\d+)?\s+to\s+(?:strength|dexterity|intelligence)\b/i.test(lower)) {
    if (/\bstrength\b/i.test(lower) && !grantedFlags?.str) flatStats.strength += val;
    if (/\bdexterity\b/i.test(lower) && !grantedFlags?.dex) flatStats.dexterity += val;
    if (/\bintelligence\b/i.test(lower) && !grantedFlags?.int) flatStats.intelligence += val;
  }
}

export function calculateBuildStats(
  build: CharacterBuild,
  overrides?: Partial<Record<EquipSlot, ParsedItem>>,
  skillTree?: SkillTreeData | null
): AggregatedStats {
  const total = createEmptyStats();
  const incMods = createEmptyIncreasedModifiers();
  const level = Math.max(1, build.level || 1);
  total.life = build.baseLife || 40 + (level - 1) * 12;
  total.mana = build.baseMana || 34 + (level - 1) * 4;
  total.spirit = build.baseSpirit || 100;
  total.accuracy = level * 6;

  if (skillTree) {
    const cls = skillTree.classes[findClassIndex(skillTree, build.className)];
    if (cls) {
      total.strength += cls.base_str;
      total.dexterity += cls.base_dex;
      total.intelligence += cls.base_int;
    }
  }

  const allSlots = new Set<EquipSlot>([
    ...(Object.keys(build.equipment) as EquipSlot[]),
    ...(overrides ? (Object.keys(overrides) as EquipSlot[]) : []),
  ]);

  for (const slot of allSlots) {
    const activeItem = overrides?.[slot] ?? build.equipment[slot];
    if (!activeItem) continue;

    const itemStats = extractItemStats(activeItem);
    (Object.keys(total) as (keyof AggregatedStats)[]).forEach((k) => {
      total[k] = Math.round((total[k] + itemStats[k]) * 10) / 10;
    });
  }

  if (skillTree && build.passiveNodes && build.passiveNodes.length > 0) {
    const seenNodes = new Set<string>();
    for (const rawId of build.passiveNodes) {
      const idStr = String(rawId);
      if (seenNodes.has(idStr)) continue;
      seenNodes.add(idStr);

      const node = resolveNodeForClass(idStr, skillTree, build.className, build.ascendancy);
      if (!node || node.classStartIndex) continue;

      if (node.grantedStrength) total.strength += node.grantedStrength;
      if (node.grantedDexterity) total.dexterity += node.grantedDexterity;
      if (node.grantedIntelligence) total.intelligence += node.grantedIntelligence;

      if (isGenericAttributeNode(node)) {
        const amount = getGenericAttributeAmount(node);
        const choice = build.attributeChoices?.[idStr];
        if (choice === 'str') total.strength += amount;
        else if (choice === 'dex') total.dexterity += amount;
        else if (choice === 'int') total.intelligence += amount;
        continue;
      }

      const grantedFlags: GrantedAttributeFlags = {
        str: Boolean(node.grantedStrength),
        dex: Boolean(node.grantedDexterity),
        int: Boolean(node.grantedIntelligence),
      };

      for (const rawStat of node.stats) {
        const formatted = formatSkillStat(rawStat);
        for (const line of formatted.split('\n')) {
          extractPassiveStatLine(line.trim(), total, incMods, grantedFlags);
        }
      }
    }
  }

  // Apply BuildConfig buffs (Onslaught, Arcane Surge, Tailwind, Resistance Penalty) & Custom Mods
  const cfg = build.config;
  if (cfg) {
    if (typeof cfg.resistancePenalty === 'number' && cfg.resistancePenalty !== 0) {
      total.fireRes += cfg.resistancePenalty;
      total.coldRes += cfg.resistancePenalty;
      total.lightningRes += cfg.resistancePenalty;
    }
    if (cfg.buffOnslaught) {
      total.attackSpeedPct += POE2_CONSTANTS.onslaughtSpeedPct;
      total.castSpeedPct += POE2_CONSTANTS.onslaughtSpeedPct;
    }
    if (cfg.buffArcaneSurge) {
      total.castSpeedPct += POE2_CONSTANTS.arcaneSurgeCastSpeedPct;
    }
    if (typeof cfg.tailwindStacks === 'number' && cfg.tailwindStacks > 0) {
      const stacks = Math.min(POE2_CONSTANTS.tailwindMaxStacks, Math.max(0, Math.round(cfg.tailwindStacks)));
      total.attackSpeedPct += stacks * POE2_CONSTANTS.tailwindSpeedPerStackPct;
      total.castSpeedPct += stacks * POE2_CONSTANTS.tailwindSpeedPerStackPct;
      incMods.evasionPct += stacks * POE2_CONSTANTS.tailwindEvasionPerStackPct;
    }
    if (Array.isArray(cfg.customMods)) {
      for (const line of cfg.customMods) {
        const trimmed = line.trim();
        if (trimmed) {
          extractPassiveStatLine(trimmed, total, incMods);
        }
      }
    }
  }

  // Apply % increased attribute modifiers before deriving Life / Accuracy / Mana bonuses
  total.strength = Math.round(total.strength * Math.max(0, 1 + incMods.strengthPct / 100));
  total.dexterity = Math.round(total.dexterity * Math.max(0, 1 + incMods.dexterityPct / 100));
  total.intelligence = Math.round(
    total.intelligence * Math.max(0, 1 + incMods.intelligencePct / 100)
  );

  // PoE 2 Strength grants +2 Life per 1 Strength
  total.life += total.strength * 2;
  // PoE 2 Dexterity grants +6 Accuracy Rating per 1 Dexterity
  total.accuracy += total.dexterity * 6;
  // PoE 2 Intelligence grants +2 Mana per 1 Intelligence
  total.mana += total.intelligence * 2;

  // Apply accumulated % increased / reduced modifiers from passives
  total.life = Math.round(total.life * Math.max(0, 1 + incMods.lifePct / 100));
  total.mana = Math.round(total.mana * Math.max(0, 1 + incMods.manaPct / 100));
  total.energyShield = Math.round(
    total.energyShield * Math.max(0, 1 + incMods.energyShieldPct / 100)
  );
  total.armour = Math.round(total.armour * Math.max(0, 1 + incMods.armourPct / 100));
  total.evasion = Math.round(total.evasion * Math.max(0, 1 + incMods.evasionPct / 100));
  total.accuracy = Math.round(total.accuracy * Math.max(0, 1 + incMods.accuracyPct / 100));

  // Estimate EHP (Effective Hit Pool) using PoB2's Armour, Evasion, and Resistance formulas
  const rawPool = total.life + total.energyShield;
  const enemyPreset = resolveEnemyPreset(cfg?.enemyIsBoss, level, cfg?.enemyLevel);
  const physMitigation = estimatePhysMitigationFrac(
    total.armour,
    enemyPreset.level,
    cfg?.enemyIsBoss
  );
  const evadeChance = estimateEvadeChanceFrac(total.evasion, enemyPreset.level);
  const clampElemRes = (r: number) => Math.min(POE2_CONSTANTS.baseMaxAllResistPct, Math.max(-200, r));
  const avgElemRes =
    (clampElemRes(total.fireRes) +
      clampElemRes(total.coldRes) +
      clampElemRes(total.lightningRes)) /
    300;
  const combinedMitigation =
    1 - (1 - physMitigation * 0.5) * (1 - evadeChance * 0.5) * (1 - avgElemRes * 0.5);
  total.ehp = Math.round(rawPool / Math.max(0.15, 1 - combinedMitigation));

  return total;
}

/**
 * PoE 2 Armour Physical Damage Reduction formula (PoB2 CalcDefence.lua):
 * DR = Armour / (Armour + 10 * RawHit), capped at 90%.
 */
export function estimatePhysMitigationFrac(
  armour: number,
  level: number,
  bossTier?: EnemyBossTier
): number {
  if (armour <= 0) return 0;
  const preset = resolveEnemyPreset(bossTier, level, level);
  const rawHit = Math.max(10, getMonsterDamage(preset.level) * preset.damageMult);
  return Math.min(
    POE2_CONSTANTS.maxPhysDrPct / 100,
    armour / (armour + POE2_CONSTANTS.armourRatio * rawHit)
  );
}

/**
 * PoE 2 Evade Chance formula (PoB2 CalcDefence.lua `monsterHitChance`):
 * Evade = (0.95 * Evasion) / (Evasion + 4 * MonsterAccuracy), capped at 95%.
 */
export function estimateEvadeChanceFrac(evasion: number, level: number): number {
  if (evasion <= 0) return 0;
  const monsterAcc = getMonsterAccuracy(level);
  return Math.min(
    POE2_CONSTANTS.maxEvadeChancePct / 100,
    (0.95 * evasion) / (evasion + 4 * monsterAcc)
  );
}

export function computeStatDeltas(
  before: AggregatedStats,
  after: AggregatedStats
): StatDelta[] {
  const deltas: StatDelta[] = [];
  (Object.keys(before) as (keyof AggregatedStats)[]).forEach((key) => {
    const diff = Math.round((after[key] - before[key]) * 10) / 10;
    if (diff !== 0) {
      deltas.push({
        key,
        label: STAT_LABELS[key].label,
        before: before[key],
        after: after[key],
        diff,
        unit: STAT_LABELS[key].unit,
      });
    }
  });
  return deltas;
}
