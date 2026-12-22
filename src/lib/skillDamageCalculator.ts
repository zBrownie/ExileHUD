import { AggregatedStats, CharacterBuild, EquipSlot, ParsedItem, SkillGroup } from '../types/poe';
import {
  GemCatalog,
  GemSupportMods,
  isDotOnlySkill,
  resolveFallbackSupportMods,
  resolveGemCatalogEntry,
} from './gemCatalog';

export interface SkillDamageBreakdown {
  mode: 'spell' | 'attack' | 'dot' | 'minion';
  gemLevelUsed: number;
  baseMin: number;
  baseMax: number;
  baseHit: number;
  increasedPct: number;
  moreMultiplier: number;
  hitsPerSecond: number;
  critChancePct: number;
  critMultiplierPct: number;
  avgHit: number;
  totalDps: number;
  hasBaseData: boolean;
}

function getEffectiveGemLevel(gemLevel: number | undefined, characterLevel: number): number {
  if (gemLevel && gemLevel > 0) return Math.min(30, Math.round(gemLevel));
  // Fallback: PoE 2 gem levels roughly scale with character level up to 20
  return Math.max(1, Math.min(20, Math.ceil(characterLevel / 4)));
}

function mergeSupportMods(a?: GemSupportMods, b?: GemSupportMods): GemSupportMods {
  return {
    cannotCrit: Boolean(a?.cannotCrit || b?.cannotCrit),
    moreDamagePct: (a?.moreDamagePct ?? 0) + (b?.moreDamagePct ?? 0),
    moreAttackSpeedPct: (a?.moreAttackSpeedPct ?? 0) + (b?.moreAttackSpeedPct ?? 0),
    moreCastSpeedPct: (a?.moreCastSpeedPct ?? 0) + (b?.moreCastSpeedPct ?? 0),
    moreCritChancePct: (a?.moreCritChancePct ?? 0) + (b?.moreCritChancePct ?? 0),
    increasedCritChancePct: (a?.increasedCritChancePct ?? 0) + (b?.increasedCritChancePct ?? 0),
  };
}

/**
 * Computes estimated Skill DPS and breakdown by combining gem base scaling,
 * character stats (items + skill tree + level), equipped weapon, and enabled support gems.
 */
export function calculateSkillDamage(
  group: SkillGroup,
  build: Pick<CharacterBuild, 'level' | 'equipment'>,
  stats: AggregatedStats,
  equipmentOverride?: Partial<Record<EquipSlot, ParsedItem>>,
  gemCatalog?: GemCatalog | null
): SkillDamageBreakdown | null {
  const active = group.activeGem;
  if (!active) return null;

  const entry = resolveGemCatalogEntry(active.name, active.skillId, gemCatalog);
  const tagsLower = new Set((active.tags ?? entry?.tags ?? []).map((t) => t.toLowerCase()));
  const gemLevel = getEffectiveGemLevel(active.level, build.level);

  const equipment = equipmentOverride ?? build.equipment;
  const weapon1 = equipment['Weapon 1']?.weapon;

  // Pure minion skills (e.g. Skeletal Arsonist, Skeletal Warrior) do not deal player hit DPS
  const isMinionOnly =
    tagsLower.has('minion') && !tagsLower.has('spell') && !tagsLower.has('attack');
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
      avgHit: 0,
      totalDps: 0,
      hasBaseData: false,
    };
  }

  // Determine Attack vs DoT-only vs Spell
  const isDotOnly = isDotOnlySkill(active.name, active.skillId, entry);
  const isAttack =
    !isDotOnly &&
    (tagsLower.has('attack') || (!tagsLower.has('spell') && Boolean(weapon1) && !entry?.levels));
  const mode: SkillDamageBreakdown['mode'] = isDotOnly ? 'dot' : isAttack ? 'attack' : 'spell';

  // 1. Base Hit Damage & Base Speed / Crit
  let baseMin = 0;
  let baseMax = 0;
  let baseRate = 1;
  let baseCrit = entry?.baseCritPct ?? 5;
  let dmgType = '';
  let hasBaseData = false;

  if (mode === 'spell' || mode === 'dot') {
    const lvlData =
      entry?.levels?.[String(gemLevel)] ??
      entry?.levels?.['20'] ??
      entry?.levels?.['1'];
    if (lvlData && lvlData.max && lvlData.max > 0) {
      baseMin = lvlData.min ?? 0;
      baseMax = lvlData.max;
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
        avgHit: 0,
        totalDps: 0,
        hasBaseData: false,
      };
    }
    const castTimeMs = entry?.castTimeMs ?? 800;
    baseRate = mode === 'dot' ? 1 : 1000 / Math.max(100, castTimeMs);
  } else {
    if (weapon1) {
      baseMin = weapon1.physMin + weapon1.elemMin + (weapon1.chaosMin ?? 0);
      baseMax = weapon1.physMax + weapon1.elemMax + (weapon1.chaosMax ?? 0);
      baseRate = weapon1.attacksPerSecond;
      baseCrit = weapon1.critChance || 5;
      hasBaseData = true;
    }
  }

  const flatAdded =
    mode === 'attack'
      ? stats.addedAttackFlatDamage
      : mode === 'spell'
        ? stats.addedSpellFlatDamage
        : 0;
  // Level scaling bonus for character level (accuracy/attribute synergy)
  const levelFactor = mode === 'dot' ? 1 : 1 + Math.max(0, build.level - 1) * 0.002;
  const baseHit = ((baseMin + baseMax) / 2 + flatAdded) * levelFactor;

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

  // Quality bonus: +0.5% increased damage per 1% quality
  if (active.quality && active.quality > 0) {
    increasedPct += active.quality * 0.5;
  }

  // 3. Multiplicative % More Modifiers from Enabled Support Gems
  let moreDamageMult = 1;
  let moreSpeedMult = 1;
  let moreCritMult = 1;
  let supportIncCrit = 0;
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
  const critMultiplierPct = 200 + stats.critDamageBonusPct;
  const critMultFactor = critMultiplierPct / 100;
  const critFrac = critChancePct / 100;

  const nonCritHit = baseHit * Math.max(0.1, 1 + increasedPct / 100) * moreDamageMult;
  const avgHit = nonCritHit * (1 - critFrac + critFrac * critMultFactor);
  const totalDps = avgHit * hitsPerSecond;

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
    avgHit: Math.round(avgHit * 10) / 10,
    totalDps: Math.round(totalDps * 10) / 10,
    hasBaseData,
  };
}
