import { AggregatedStats, CharacterBuild, EquipSlot, ParsedItem, SkillGroup } from '../types/poe';
import {
  GemCatalog,
  GemSupportMods,
  isDotOnlySkill,
  resolveFallbackSupportMods,
  resolveGemCatalogEntry,
} from './gemCatalog';
import {
  POE2_CONSTANTS,
  getMonsterEvasion,
  resolveEnemyPreset,
} from './poe2Constants';

export interface SkillDamageBreakdown {
  mode: 'spell' | 'attack' | 'dot' | 'minion' | 'utility';
  gemLevelUsed: number;
  baseMin: number;
  baseMax: number;
  baseHit: number;
  increasedPct: number;
  moreMultiplier: number;
  hitsPerSecond: number;
  critChancePct: number;
  critMultiplierPct: number;
  hitChancePct: number;
  enemyMitigationMult: number;
  avgHit: number;
  totalDps: number;
  hasBaseData: boolean;
}

function getEffectiveGemLevel(
  gemLevel: number | undefined,
  characterLevel: number,
  bonusLevels = 0
): number {
  const base =
    gemLevel && gemLevel > 0
      ? Math.round(gemLevel)
      : Math.max(1, Math.min(20, Math.ceil(characterLevel / 4)));
  return Math.max(1, Math.min(40, base + Math.max(0, Math.round(bonusLevels))));
}

/**
 * PoE 2 Player Attack Hit Chance formula (PoB2 CalcDefence.lua `hitChance`):
 * HitChance = (Accuracy * 1.25) / (Accuracy + MonsterEvasion * 0.3), clamped [5%, 100%].
 */
function estimateAttackHitChance(accuracy: number, enemyLevel: number): number {
  if (accuracy <= 0) return 1;
  const monsterEvasion = getMonsterEvasion(enemyLevel);
  const raw = (accuracy * 1.25) / (accuracy + monsterEvasion * 0.3);
  return Math.min(1, Math.max(POE2_CONSTANTS.minHitChancePct / 100, raw));
}

function computeEnemyDamageMultiplier(
  dmgType: string,
  tagsLower: Set<string>,
  penetrationPct: number,
  build: Pick<CharacterBuild, 'level' | 'config'>
): number {
  const cfg = build.config;
  const preset = resolveEnemyPreset(cfg?.enemyIsBoss, build.level, cfg?.enemyLevel);

  let primaryType = dmgType;
  if (!primaryType) {
    if (tagsLower.has('fire')) primaryType = 'fire';
    else if (tagsLower.has('cold')) primaryType = 'cold';
    else if (tagsLower.has('lightning')) primaryType = 'lightning';
    else if (tagsLower.has('chaos')) primaryType = 'chaos';
    else if (tagsLower.has('physical')) primaryType = 'physical';
  }

  let resMult = 1;
  if (primaryType === 'fire' || primaryType === 'cold' || primaryType === 'lightning') {
    const baseRes =
      primaryType === 'fire'
        ? (cfg?.enemyFireResist ?? preset.eleResist)
        : primaryType === 'cold'
          ? (cfg?.enemyColdResist ?? preset.eleResist)
          : (cfg?.enemyLightningResist ?? preset.eleResist);
    const hasExposure =
      (primaryType === 'fire' && cfg?.enemyFireExposure) ||
      (primaryType === 'cold' && cfg?.enemyColdExposure) ||
      (primaryType === 'lightning' && cfg?.enemyLightningExposure);
    const exposureReduction = hasExposure
      ? POE2_CONSTANTS.exposureBasePct * preset.exposureEffectMult
      : 0;
    const afterExposure = Math.max(-200, Math.min(75, baseRes - exposureReduction));
    // PoE 2 penetration reduces positive resistance down to 0%
    const effectiveRes =
      afterExposure > 0 ? Math.max(0, afterExposure - penetrationPct) : afterExposure;
    resMult = Math.max(0, 1 - effectiveRes / 100);
  } else if (primaryType === 'chaos') {
    const chaosRes = Math.max(-200, Math.min(75, cfg?.enemyChaosResist ?? preset.chaosResist));
    resMult = Math.max(0, 1 - chaosRes / 100);
  }

  const shockMult = cfg?.conditionEnemyShocked
    ? 1 + (cfg.conditionShockEffect ?? POE2_CONSTANTS.baseShockMagnitudePct) / 100
    : 1;

  return resMult * shockMult;
}

function mergeSupportMods(a?: GemSupportMods, b?: GemSupportMods): GemSupportMods {
  return {
    cannotCrit: Boolean(a?.cannotCrit || b?.cannotCrit),
    moreDamagePct: (a?.moreDamagePct ?? 0) + (b?.moreDamagePct ?? 0),
    moreAttackSpeedPct: (a?.moreAttackSpeedPct ?? 0) + (b?.moreAttackSpeedPct ?? 0),
    moreCastSpeedPct: (a?.moreCastSpeedPct ?? 0) + (b?.moreCastSpeedPct ?? 0),
    moreCritChancePct: (a?.moreCritChancePct ?? 0) + (b?.moreCritChancePct ?? 0),
    increasedCritChancePct: (a?.increasedCritChancePct ?? 0) + (b?.increasedCritChancePct ?? 0),
    moreCritDamagePct: (a?.moreCritDamagePct ?? 0) + (b?.moreCritDamagePct ?? 0),
    penetrationPct: (a?.penetrationPct ?? 0) + (b?.penetrationPct ?? 0),
  };
}

/**
 * Computes estimated Skill DPS and breakdown by combining gem base scaling,
 * character stats (items + skill tree + level), equipped weapon, and enabled support gems.
 */
export function calculateSkillDamage(
  group: SkillGroup,
  build: Pick<CharacterBuild, 'level' | 'equipment' | 'config'>,
  stats: AggregatedStats,
  equipmentOverride?: Partial<Record<EquipSlot, ParsedItem>>,
  gemCatalog?: GemCatalog | null
): SkillDamageBreakdown | null {
  const active = group.activeGem;
  if (!active) return null;

  const entry = resolveGemCatalogEntry(active.name, active.skillId, gemCatalog);
  const tagsLower = new Set((active.tags ?? entry?.tags ?? []).map((t) => t.toLowerCase()));

  const equipment = equipmentOverride ?? build.equipment;
  const weapon1 = equipment['Weapon 1']?.weapon;
  const weapon2 = equipment['Weapon 2']?.weapon;

  // Determine mode early so +X to Level of ... Skills can be applied accurately
  const isMinionOnly =
    tagsLower.has('minion') && !tagsLower.has('spell') && !tagsLower.has('attack');
  const isDotOnly = isDotOnlySkill(active.name, active.skillId, entry);
  const isAttack =
    !isDotOnly &&
    (tagsLower.has('attack') || (!tagsLower.has('spell') && Boolean(weapon1) && !entry?.levels));
  const preliminaryMode: 'spell' | 'attack' | 'dot' = isDotOnly
    ? 'dot'
    : isAttack
      ? 'attack'
      : 'spell';

  const baseLvl1Type = entry?.levels?.['1']?.damageType ?? '';
  let gemLevelBonus = stats.gemLevelBonusAll;
  if (preliminaryMode === 'spell' || preliminaryMode === 'dot' || tagsLower.has('spell')) {
    gemLevelBonus += stats.gemLevelBonusSpell;
  }
  if (preliminaryMode === 'attack' || tagsLower.has('attack')) {
    gemLevelBonus += stats.gemLevelBonusAttack;
  }
  if (baseLvl1Type === 'fire' || tagsLower.has('fire')) gemLevelBonus += stats.gemLevelBonusFire;
  if (baseLvl1Type === 'cold' || tagsLower.has('cold')) gemLevelBonus += stats.gemLevelBonusCold;
  if (baseLvl1Type === 'lightning' || tagsLower.has('lightning')) {
    gemLevelBonus += stats.gemLevelBonusLightning;
  }
  if (baseLvl1Type === 'chaos' || tagsLower.has('chaos')) gemLevelBonus += stats.gemLevelBonusChaos;
  if (baseLvl1Type === 'physical' || tagsLower.has('physical')) {
    gemLevelBonus += stats.gemLevelBonusPhysical;
  }
  if (tagsLower.has('minion')) gemLevelBonus += stats.gemLevelBonusMinion;

  const gemLevel = getEffectiveGemLevel(active.level, build.level, gemLevelBonus);

  // Pure minion skills (e.g. Skeletal Arsonist, Skeletal Warrior) do not deal player hit DPS
  if (isMinionOnly) {
    return {
      mode: 'minion',
      gemLevelUsed: gemLevel,
      baseMin: 0,
      baseMax: 0,
      baseHit: 0,
      increasedPct: 0,
      moreMultiplier: 1,
      hitsPerSecond: 0,
      critChancePct: 0,
      critMultiplierPct: 200,
      hitChancePct: 100,
      enemyMitigationMult: 1,
      avgHit: 0,
      totalDps: 0,
      hasBaseData: false,
    };
  }

  if (entry?.skillModeHint === 'utility') {
    return {
      mode: 'utility',
      gemLevelUsed: gemLevel,
      baseMin: 0,
      baseMax: 0,
      baseHit: 0,
      increasedPct: 0,
      moreMultiplier: 1,
      hitsPerSecond: 0,
      critChancePct: 0,
      critMultiplierPct: 200,
      hitChancePct: 100,
      enemyMitigationMult: 1,
      avgHit: 0,
      totalDps: 0,
      hasBaseData: false,
    };
  }

  const mode: SkillDamageBreakdown['mode'] = preliminaryMode;

  // 1. Base Hit Damage & Base Speed / Crit
  let baseMin = 0;
  let baseMax = 0;
  let baseRate = 1;
  let baseCrit = entry?.baseCritPct ?? 5;
  let dmgType = '';
  let hasBaseData = false;
  let damageEffectivenessPct = entry?.damageEffectivenessPct ?? 100;
  let dotPerSecOverride = 0;

  if (mode === 'spell' || mode === 'dot') {
    const lvlData =
      entry?.levels?.[String(gemLevel)] ??
      entry?.levels?.['20'] ??
      entry?.levels?.['1'];
    if (lvlData && ((lvlData.max && lvlData.max > 0) || (lvlData.dotPerSec && lvlData.dotPerSec > 0))) {
      baseMin = lvlData.min ?? 0;
      baseMax = lvlData.max ?? 0;
      dotPerSecOverride = lvlData.dotPerSec ?? 0;
      damageEffectivenessPct = lvlData.damageEffectivenessPct ?? damageEffectivenessPct;
      dmgType = lvlData.damageType ?? '';
      hasBaseData = true;
    } else {
      return {
        mode,
        gemLevelUsed: gemLevel,
        baseMin: 0,
        baseMax: 0,
        baseHit: 0,
        increasedPct: 0,
        moreMultiplier: 1,
        hitsPerSecond: 0,
        critChancePct: 0,
        critMultiplierPct: 200,
        hitChancePct: 100,
        enemyMitigationMult: 1,
        avgHit: 0,
        totalDps: 0,
        hasBaseData: false,
      };
    }
    const castTimeMs = entry?.castTimeMs ?? 800;
    baseRate = mode === 'dot' ? 1 : 1000 / Math.max(100, castTimeMs);
  } else {
    if (weapon1) {
      const lvlData =
        entry?.levels?.[String(gemLevel)] ??
        entry?.levels?.['20'] ??
        entry?.levels?.['1'];
      damageEffectivenessPct = lvlData?.damageEffectivenessPct ?? damageEffectivenessPct;
      const skillAttackSpeedPct = lvlData?.attackSpeedPct ?? entry?.attackSpeedPct ?? 100;

      const w1Min = weapon1.physMin + weapon1.elemMin + (weapon1.chaosMin ?? 0);
      const w1Max = weapon1.physMax + weapon1.elemMax + (weapon1.chaosMax ?? 0);
      if (weapon2) {
        const w2Min = weapon2.physMin + weapon2.elemMin + (weapon2.chaosMin ?? 0);
        const w2Max = weapon2.physMax + weapon2.elemMax + (weapon2.chaosMax ?? 0);
        baseMin = (w1Min + w2Min) / 2;
        baseMax = (w1Max + w2Max) / 2;
        // PoE 2 dual wielding grants 10% more Attack Speed
        baseRate = ((weapon1.attacksPerSecond + weapon2.attacksPerSecond) / 2) * 1.1 * (skillAttackSpeedPct / 100);
        baseCrit = ((weapon1.critChance || 5) + (weapon2.critChance || 5)) / 2;
      } else {
        baseMin = w1Min;
        baseMax = w1Max;
        baseRate = weapon1.attacksPerSecond * (skillAttackSpeedPct / 100);
        baseCrit = weapon1.critChance || 5;
      }
      hasBaseData = true;
    }
  }

  const flatAdded =
    mode === 'attack'
      ? stats.addedAttackFlatDamage
      : mode === 'spell'
        ? stats.addedSpellFlatDamage
        : 0;
  const dmgEffFactor = damageEffectivenessPct / 100;
  const extraDamageMult =
    mode === 'dot'
      ? 1
      : 1 +
        Math.max(
          0,
          (stats.gainAsExtraFirePct +
            stats.gainAsExtraColdPct +
            stats.gainAsExtraLightningPct +
            stats.gainAsExtraChaosPct) /
            100
        );
  const baseHit =
    mode === 'dot' && dotPerSecOverride > 0
      ? dotPerSecOverride
      : mode === 'attack'
        ? ((baseMin + baseMax) / 2 + flatAdded) * dmgEffFactor * extraDamageMult
        : ((baseMin + baseMax) / 2 + flatAdded * dmgEffFactor) * extraDamageMult;

  // 2. Relevant % Increased Damage from Items + Skill Tree + Gem Quality
  let increasedPct = 0;
  if (mode === 'spell' || mode === 'dot') {
    increasedPct += stats.increasedSpellDamage;
  } else {
    increasedPct += stats.increasedPhysicalDamage;
  }

  const isElem =
    dmgType === 'fire' ||
    dmgType === 'cold' ||
    dmgType === 'lightning' ||
    tagsLower.has('fire') ||
    tagsLower.has('cold') ||
    tagsLower.has('lightning');

  if (isElem) increasedPct += stats.increasedElementalDamage;
  if (dmgType === 'fire' || tagsLower.has('fire')) increasedPct += stats.increasedFireDamage;
  if (dmgType === 'cold' || tagsLower.has('cold')) increasedPct += stats.increasedColdDamage;
  if (dmgType === 'lightning' || tagsLower.has('lightning'))
    increasedPct += stats.increasedLightningDamage;
  if (dmgType === 'chaos' || tagsLower.has('chaos')) increasedPct += stats.increasedChaosDamage;
  if (tagsLower.has('projectile')) increasedPct += stats.increasedProjectileDamage;
  if (tagsLower.has('area') || tagsLower.has('aoe')) increasedPct += stats.increasedAreaDamage;
  if (tagsLower.has('melee')) increasedPct += stats.increasedMeleeDamage;
  if (mode === 'dot') increasedPct += stats.increasedDotDamage;
  if (tagsLower.has('totem')) increasedPct += stats.increasedTotemDamage;

  // Quality bonus: +0.5% increased damage per 1% quality
  if (active.quality && active.quality > 0) {
    increasedPct += active.quality * 0.5;
  }

  // 3. Multiplicative % More Modifiers from Enabled Support Gems
  let moreDamageMult = 1;
  let moreSpeedMult = 1;
  let moreCritMult = 1;
  let supportIncCrit = 0;
  let supportMoreCritDmg = 0;
  let supportPenetrationPct = 0;
  let cannotCrit = false;

  for (const sup of group.supports) {
    if (!sup.enabled) continue;
    const supEntry = resolveGemCatalogEntry(sup.name, sup.skillId, gemCatalog);
    const supLvl = getEffectiveGemLevel(sup.level, build.level);
    const levelMods =
      supEntry?.levels?.[String(supLvl)]?.supportMods ?? supEntry?.levels?.['1']?.supportMods;
    const baseMods =
      supEntry?.supportMods ?? resolveFallbackSupportMods(sup.name, sup.skillId);
    const mods = mergeSupportMods(baseMods, levelMods);

    if (mods.cannotCrit) cannotCrit = true;
    if (mods.moreDamagePct) moreDamageMult *= Math.max(0.1, 1 + mods.moreDamagePct / 100);
    const speedPct =
      mode === 'attack' ? mods.moreAttackSpeedPct ?? 0 : mods.moreCastSpeedPct ?? 0;
    if (speedPct && mode !== 'dot') moreSpeedMult *= Math.max(0.1, 1 + speedPct / 100);
    if (mods.moreCritChancePct) moreCritMult *= Math.max(0, 1 + mods.moreCritChancePct / 100);
    if (mods.increasedCritChancePct) supportIncCrit += mods.increasedCritChancePct;
    if (mods.moreCritDamagePct) supportMoreCritDmg += mods.moreCritDamagePct;
    if (mods.penetrationPct) supportPenetrationPct += mods.penetrationPct;
  }

  // 4. Speed & Critical Strike (DoT-only skills do not crit and do not scale with cast speed)
  const speedInc = mode === 'attack' ? stats.attackSpeedPct : stats.castSpeedPct;
  const hitsPerSecond =
    mode === 'dot'
      ? 1
      : Math.max(0.1, baseRate * (1 + speedInc / 100) * moreSpeedMult);

  const critChancePct =
    cannotCrit || mode === 'dot'
      ? 0
      : Math.min(
          100,
          Math.max(0, baseCrit * (1 + (stats.critChancePct + supportIncCrit) / 100) * moreCritMult)
        );

  // PoE 2 base crit damage bonus is +100% (2.0x multiplier)
  const critMultiplierPct = 200 + stats.critDamageBonusPct + supportMoreCritDmg;
  const critMultFactor = critMultiplierPct / 100;
  const critFrac = critChancePct / 100;

  const enemyPreset = resolveEnemyPreset(
    build.config?.enemyIsBoss,
    build.level,
    build.config?.enemyLevel
  );
  const enemyMitigationMult = computeEnemyDamageMultiplier(
    dmgType,
    tagsLower,
    supportPenetrationPct,
    build
  );

  const nonCritHit = baseHit * Math.max(0.1, 1 + increasedPct / 100) * moreDamageMult;
  const avgHit =
    nonCritHit * (1 - critFrac + critFrac * critMultFactor) * enemyMitigationMult;
  const hitChanceMult =
    mode === 'attack' ? estimateAttackHitChance(stats.accuracy, enemyPreset.level) : 1;
  const totalDps = avgHit * hitsPerSecond * hitChanceMult;

  return {
    mode,
    gemLevelUsed: gemLevel,
    baseMin,
    baseMax,
    baseHit: Math.round(baseHit * 10) / 10,
    increasedPct: Math.round(increasedPct * 10) / 10,
    moreMultiplier: Math.round(moreDamageMult * 100) / 100,
    hitsPerSecond: Math.round(hitsPerSecond * 100) / 100,
    critChancePct: Math.round(critChancePct * 10) / 10,
    critMultiplierPct: Math.round(critMultiplierPct),
    hitChancePct: Math.round(hitChanceMult * 1000) / 10,
    enemyMitigationMult: Math.round(enemyMitigationMult * 1000) / 1000,
    avgHit: Math.round(avgHit * 10) / 10,
    totalDps: Math.round(totalDps * 10) / 10,
    hasBaseData,
  };
}
