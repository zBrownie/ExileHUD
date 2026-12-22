import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { GitFork, Shield, Sparkles, Swords, User } from 'lucide-react';
import { buildEffectiveEquipmentSnapshot } from '../lib/itemSets';
import { summarizeTreeStats } from '../lib/skillTree';
import { estimateEvadeChanceFrac, estimatePhysMitigationFrac } from '../lib/statCalculator';
import { useBuildStats, useBuildStore } from '../stores/useBuildStore';
import { EQUIP_SLOTS, EnemyBossTier, EquipSlot } from '../types/poe';
import { ItemIcon } from './ItemIcon';
import { SkillsTab } from './character/SkillsTab';

export type CharacterStatsTab = 'stats' | 'items' | 'tree' | 'skills';

interface CharacterStatsContentProps {
  lastZone: string | null;
  onOpenSkillTree: () => void;
  onSelectSlot?: (slot: EquipSlot) => void;
  compact?: boolean;
}

function formatDiff(after: number, before: number): string | null {
  const diff = Math.round((after - before) * 10) / 10;
  if (diff === 0) return null;
  return diff > 0 ? `+${diff}` : `${diff}`;
}

export function ClassCrestSvg({ className }: { className: string }) {
  const lower = className.toLowerCase();
  let accent = '#6e8ec4';
  if (lower.includes('witch') || lower.includes('sorceress')) accent = '#7aa4e8';
  else if (lower.includes('warrior')) accent = '#d96b4e';
  else if (lower.includes('ranger') || lower.includes('huntress')) accent = '#62b878';
  else if (lower.includes('monk')) accent = '#d4b56a';
  else if (lower.includes('mercenary')) accent = '#c98a52';
  else if (lower.includes('druid')) accent = '#7ec472';

  return (
    <svg viewBox="0 0 64 64" className="cs-portrait-svg" aria-hidden="true">
      <defs>
        <radialGradient id="csPortraitGlow" cx="50%" cy="42%" r="55%">
          <stop offset="0%" stopColor={accent} stopOpacity="0.38" />
          <stop offset="65%" stopColor="#121a28" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#07090d" stopOpacity="1" />
        </radialGradient>
      </defs>
      <rect width="64" height="64" fill="url(#csPortraitGlow)" />
      <path
        d="M32 10c-8.5 0-14 7.5-15 17-1 8-4.5 14-7 21h44c-2.5-7-6-13-7-21-1-9.5-6.5-17-15-17z"
        fill="#0c0f15"
        stroke={accent}
        strokeOpacity="0.45"
        strokeWidth="1.2"
      />
      <ellipse
        cx="32"
        cy="28"
        rx="7.5"
        ry="9.5"
        fill="#171d28"
        stroke={accent}
        strokeOpacity="0.3"
      />
      <path
        d="M27 27.5c1.5 1 3.2 1 4.2 0M32.8 27.5c1 1 2.7 1 4.2 0"
        stroke={accent}
        strokeWidth="1.2"
        strokeLinecap="round"
        opacity="0.8"
      />
    </svg>
  );
}

export function CharacterStatsContent({
  lastZone,
  onOpenSkillTree,
  onSelectSlot,
  compact = false,
}: CharacterStatsContentProps) {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<CharacterStatsTab>('stats');
  const build = useBuildStore((s) => s.build);
  const testOverrides = useBuildStore((s) => s.testOverrides);
  const skillTreeData = useBuildStore((s) => s.skillTreeData);
  const ensureSkillTreeLoaded = useBuildStore((s) => s.ensureSkillTreeLoaded);
  const updateBuildConfig = useBuildStore((s) => s.updateBuildConfig);
  const { baseStats, previewStats: stats } = useBuildStats();

  useEffect(() => {
    void ensureSkillTreeLoaded();
  }, [ensureSkillTreeLoaded]);

  const effectiveEquipment = useMemo(
    () => buildEffectiveEquipmentSnapshot(build.equipment, testOverrides),
    [build.equipment, testOverrides]
  );

  const derived = useMemo(() => {
    let itemArmour = 0;
    let itemEs = 0;
    let itemEvasion = 0;
    let blockChance = 0;

    for (const item of Object.values(effectiveEquipment)) {
      if (!item) continue;
      itemArmour += item.defenses.armour;
      itemEs += item.defenses.energyShield;
      itemEvasion += item.defenses.evasion;
      blockChance += item.defenses.blockChance;
    }

    const level = Math.max(1, build.level || 1);
    const enemyLevel = build.config?.enemyLevel ?? (
      build.config?.enemyIsBoss === 'Pinnacle' || build.config?.enemyIsBoss === 'Uber'
        ? Math.max(82, level)
        : level
    );
    const physDrPct = Math.round(
      estimatePhysMitigationFrac(stats.armour, enemyLevel, build.config?.enemyIsBoss) * 100
    );
    const evadePct = Math.round(estimateEvadeChanceFrac(stats.evasion, enemyLevel) * 100);
    const cappedBlock = Math.min(50, Math.round(blockChance));

    return {
      itemArmour: Math.round(itemArmour),
      itemEs: Math.round(itemEs),
      itemEvasion: Math.round(itemEvasion),
      physDrPct,
      evadePct,
      blockPct: cappedBlock,
      passiveCount: build.passiveNodeCount ?? build.passiveNodes?.length ?? 0,
    };
  }, [build, effectiveEquipment, stats]);

  const treeSummary = useMemo(() => {
    if (!skillTreeData || !build.passiveNodes || build.passiveNodes.length === 0) {
      return null;
    }
    const allocated = new Set(build.passiveNodes.map((n) => String(n)));
    return summarizeTreeStats(
      allocated,
      skillTreeData,
      build.className,
      build.ascendancy,
      build.attributeChoices
    );
  }, [skillTreeData, build.passiveNodes, build.className, build.ascendancy, build.attributeChoices]);

  const sourceLabel =
    build.source === 'pob2'
      ? t('characterSheet.sourcePob2')
      : build.source === 'ggg-oauth'
        ? t('characterSheet.sourceGgg')
        : t('characterSheet.sourceSample');

  const subLocation =
    lastZone ||
    (build.ascendancy && build.ascendancy !== 'None'
      ? build.ascendancy
      : t('characterSheet.defaultRegion'));

  const renderStatDelta = (after: number, before: number) => {
    const text = formatDiff(after, before);
    if (!text) return null;
    const isPos = after > before;
    return <span className={`cs-delta ${isPos ? 'pos' : 'neg'}`}>{text}</span>;
  };

  return (
    <div className={`cs-content-root ${compact ? 'compact' : ''}`}>
      {/* Hero Identity + Attributes */}
      <section className="cs-hero">
        <div className="cs-hero-left">
          <div className="cs-level-class">
            {t('characterSheet.levelClass', {
              level: build.level,
              className: build.className,
            })}
          </div>
          <div className="cs-location">{subLocation}</div>
          <div className="cs-league">{sourceLabel}</div>
        </div>

        <div className="cs-hero-center">
          <div className="cs-nameplate">{build.name}</div>
          <div className="cs-portrait-frame">
            <ClassCrestSvg className={build.className} />
          </div>
        </div>

        <div className="cs-hero-right">
          <div className="cs-attr-row">
            <span className="cs-attr-lbl str">{t('stats.strength')}</span>
            <span className="cs-attr-val">
              {stats.strength}
              {renderStatDelta(stats.strength, baseStats.strength)}
            </span>
          </div>
          <div className="cs-attr-row">
            <span className="cs-attr-lbl dex">{t('stats.dexterity')}</span>
            <span className="cs-attr-val">
              {stats.dexterity}
              {renderStatDelta(stats.dexterity, baseStats.dexterity)}
            </span>
          </div>
          <div className="cs-attr-row">
            <span className="cs-attr-lbl int">{t('stats.intelligence')}</span>
            <span className="cs-attr-val">
              {stats.intelligence}
              {renderStatDelta(stats.intelligence, baseStats.intelligence)}
            </span>
          </div>
        </div>
      </section>

      {/* Tabs */}
      <nav className="cs-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'stats'}
          className={`cs-tab-btn ${activeTab === 'stats' ? 'active' : ''}`}
          onClick={() => setActiveTab('stats')}
        >
          <User size={13} />
          <span>{t('characterSheet.tabs.stats')}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'items'}
          className={`cs-tab-btn ${activeTab === 'items' ? 'active' : ''}`}
          onClick={() => setActiveTab('items')}
        >
          <Shield size={13} />
          <span>{t('characterSheet.tabs.items')}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'tree'}
          className={`cs-tab-btn ${activeTab === 'tree' ? 'active' : ''}`}
          onClick={() => setActiveTab('tree')}
        >
          <GitFork size={13} />
          <span>{t('characterSheet.tabs.tree')}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'skills'}
          className={`cs-tab-btn ${activeTab === 'skills' ? 'active' : ''}`}
          onClick={() => setActiveTab('skills')}
        >
          <Sparkles size={13} />
          <span>{t('characterSheet.tabs.skills')}</span>
        </button>
      </nav>

      {/* Scrollable Tab Content */}
      <div className="cs-scroll">
        {activeTab === 'stats' && (
          <>
            {/* 4 Primary Vitals */}
            <section className="cs-vitals-grid">
              <div className="cs-vital-card">
                <span className="cs-vital-icon life" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="22" height="22">
                    <path
                      d="M12 20.5s-7-4.5-8.5-9.2C2.3 7.6 4.7 4.5 7.8 4.5c1.9 0 3.3 1 4.2 2.2.9-1.2 2.3-2.2 4.2-2.2 3.1 0 5.5 3.1 4.3 6.8C19 16 12 20.5 12 20.5z"
                      fill="#b83b3b"
                      stroke="#e59898"
                      strokeWidth="1.1"
                    />
                  </svg>
                </span>
                <span className="cs-vital-lbl">{t('characterSheet.life')}</span>
                <span className="cs-vital-val">
                  {stats.life}
                  {renderStatDelta(stats.life, baseStats.life)}
                </span>
              </div>

              <div className="cs-vital-card">
                <span className="cs-vital-icon es" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="22" height="22">
                    <path
                      d="M12 3l7 3v5.5c0 4.6-3 8.4-7 9.5-4-1.1-7-4.9-7-9.5V6l7-3z"
                      fill="#3d8da8"
                      stroke="#9ee2f5"
                      strokeWidth="1.1"
                    />
                  </svg>
                </span>
                <span className="cs-vital-lbl">{t('characterSheet.energyShield')}</span>
                <span className="cs-vital-val">
                  {stats.energyShield}
                  {renderStatDelta(stats.energyShield, baseStats.energyShield)}
                </span>
              </div>

              <div className="cs-vital-card">
                <span className="cs-vital-icon mana" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="22" height="22">
                    <path
                      d="M12 3.5c3.5 4.2 6.5 7.7 6.5 11a6.5 6.5 0 1 1-13 0c0-3.3 3-6.8 6.5-11z"
                      fill="#355fa8"
                      stroke="#9bbcf5"
                      strokeWidth="1.1"
                    />
                  </svg>
                </span>
                <span className="cs-vital-lbl">{t('characterSheet.mana')}</span>
                <span className="cs-vital-val">
                  {stats.mana}
                  {renderStatDelta(stats.mana, baseStats.mana)}
                </span>
              </div>

              <div className="cs-vital-card">
                <span className="cs-vital-icon spirit" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="22" height="22">
                    <circle cx="12" cy="12" r="5" fill="#c7954a" stroke="#f5d99b" strokeWidth="1.1" />
                    <ellipse
                      cx="12"
                      cy="12"
                      rx="9.5"
                      ry="3.6"
                      transform="rotate(-28 12 12)"
                      fill="none"
                      stroke="#e3be76"
                      strokeWidth="1.1"
                    />
                  </svg>
                </span>
                <span className="cs-vital-lbl">{t('characterSheet.spirit')}</span>
                <span className="cs-vital-val">
                  {stats.spirit}
                  {renderStatDelta(stats.spirit, baseStats.spirit)}
                </span>
              </div>
            </section>

            {/* 3 Defense Alcoves */}
            <section className="cs-defenses-grid">
              <div className="cs-defense-arch">
                <span className="cs-defense-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="20" height="20">
                    <path
                      d="M6 5l6-2 6 2 1 5-3 2v7l-4 2-4-2v-7l-3-2 1-5z"
                      fill="#9b9384"
                      stroke="#ded4be"
                      strokeWidth="1"
                    />
                  </svg>
                </span>
                <span className="cs-defense-lbl">{t('characterSheet.armour')}</span>
                <span className="cs-defense-val">{derived.physDrPct}%</span>
              </div>

              <div className="cs-defense-arch">
                <span className="cs-defense-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="20" height="20">
                    <path
                      d="M4 16c4-1 7-4 8-10 2 3 5 5 8 5-3 4-7 7-16 5z"
                      fill="#b3ab99"
                      stroke="#e8dfc8"
                      strokeWidth="1"
                    />
                  </svg>
                </span>
                <span className="cs-defense-lbl">{t('characterSheet.evasion')}</span>
                <span className="cs-defense-val">{derived.evadePct}%</span>
              </div>

              <div className="cs-defense-arch">
                <span className="cs-defense-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="20" height="20">
                    <path
                      d="M12 3l6.5 2.6v5.8c0 4.3-2.7 7.8-6.5 9.6-3.8-1.8-6.5-5.3-6.5-9.6V5.6L12 3z"
                      fill="#8f8778"
                      stroke="#ded4be"
                      strokeWidth="1"
                    />
                  </svg>
                </span>
                <span className="cs-defense-lbl">{t('characterSheet.block')}</span>
                <span className="cs-defense-val">{derived.blockPct}%</span>
              </div>
            </section>

            {/* Resistances 2x2 */}
            <section className="cs-res-section">
              <div className="cs-res-header">
                <span>{t('characterSheet.resistances')}</span>
              </div>
              <div className="cs-res-grid">
                <div className="cs-res-item">
                  <span className="cs-res-orb fire">🔥</span>
                  <span className="cs-res-name">{t('characterSheet.fire')}</span>
                  <span className="cs-res-val">
                    {stats.fireRes}% ({Math.min(75, stats.fireRes)}%)
                  </span>
                </div>
                <div className="cs-res-item">
                  <span className="cs-res-orb cold">❄</span>
                  <span className="cs-res-name">{t('characterSheet.cold')}</span>
                  <span className="cs-res-val">
                    {stats.coldRes}% ({Math.min(75, stats.coldRes)}%)
                  </span>
                </div>
                <div className="cs-res-item">
                  <span className="cs-res-orb lightning">⚡</span>
                  <span className="cs-res-name">{t('characterSheet.lightning')}</span>
                  <span className="cs-res-val">
                    {stats.lightningRes}% ({Math.min(75, stats.lightningRes)}%)
                  </span>
                </div>
                <div className="cs-res-item">
                  <span className="cs-res-orb chaos">🌀</span>
                  <span className="cs-res-name">{t('characterSheet.chaos')}</span>
                  <span className="cs-res-val">
                    {stats.chaosRes}% ({Math.min(75, stats.chaosRes)}%)
                  </span>
                </div>
              </div>
            </section>

            {/* Detailed Breakdown */}
            <section className="cs-details">
              <div className="cs-detail-group">
                <h3>{t('characterSheet.life')}</h3>
                <div className="cs-detail-row">
                  <span className="cs-detail-lbl">{t('characterSheet.maxLife')}</span>
                  <span className="cs-detail-val">{stats.life}</span>
                </div>
                <div className="cs-detail-row">
                  <span className="cs-detail-lbl">{t('characterSheet.baseLife')}</span>
                  <span className="cs-detail-val">{build.baseLife}</span>
                </div>
                <div className="cs-detail-row">
                  <span className="cs-detail-lbl">{t('characterSheet.estimatedEhp')}</span>
                  <span className="cs-detail-val">{stats.ehp}</span>
                </div>
              </div>

              <div className="cs-detail-group">
                <h3>{t('characterSheet.energyShield')}</h3>
                <div className="cs-detail-row">
                  <span className="cs-detail-lbl">{t('characterSheet.maxEs')}</span>
                  <span className="cs-detail-val">{stats.energyShield}</span>
                </div>
                <div className="cs-detail-row">
                  <span className="cs-detail-lbl">{t('characterSheet.itemEs')}</span>
                  <span className="cs-detail-val">{derived.itemEs}</span>
                </div>
              </div>

              <div className="cs-detail-group">
                <h3>{t('characterSheet.mana')}</h3>
                <div className="cs-detail-row">
                  <span className="cs-detail-lbl">{t('characterSheet.maxMana')}</span>
                  <span className="cs-detail-val">{stats.mana}</span>
                </div>
                <div className="cs-detail-row">
                  <span className="cs-detail-lbl">{t('characterSheet.baseMana')}</span>
                  <span className="cs-detail-val">{build.baseMana}</span>
                </div>
              </div>

              <div className="cs-detail-group">
                <h3>{t('characterSheet.armour')}</h3>
                <div className="cs-detail-row">
                  <span className="cs-detail-lbl">{t('characterSheet.armourRating')}</span>
                  <span className="cs-detail-val">{stats.armour}</span>
                </div>
                <div className="cs-detail-row">
                  <span className="cs-detail-lbl">{t('characterSheet.estPhysDr')}</span>
                  <span className="cs-detail-val">{derived.physDrPct}%</span>
                </div>
                <div className="cs-detail-row">
                  <span className="cs-detail-lbl">{t('characterSheet.itemArmour')}</span>
                  <span className="cs-detail-val">{derived.itemArmour}</span>
                </div>
              </div>

              <div className="cs-detail-group">
                <h3>{t('characterSheet.evasion')}</h3>
                <div className="cs-detail-row">
                  <span className="cs-detail-lbl">{t('characterSheet.evasionRating')}</span>
                  <span className="cs-detail-val">{stats.evasion}</span>
                </div>
                <div className="cs-detail-row">
                  <span className="cs-detail-lbl">{t('characterSheet.estEvade')}</span>
                  <span className="cs-detail-val">{derived.evadePct}%</span>
                </div>
              </div>

              <div className="cs-detail-group">
                <h3>{t('characterSheet.offenseSection')}</h3>
                <div className="cs-detail-row">
                  <span className="cs-detail-lbl">{t('stats.weaponDps')}</span>
                  <span className="cs-detail-val">{stats.weaponDps}</span>
                </div>
                <div className="cs-detail-row">
                  <span className="cs-detail-lbl">{t('stats.physDps')}</span>
                  <span className="cs-detail-val">{stats.physDps}</span>
                </div>
                <div className="cs-detail-row">
                  <span className="cs-detail-lbl">{t('stats.elemDps')}</span>
                  <span className="cs-detail-val">{stats.elemDps}</span>
                </div>
                <div className="cs-detail-row">
                  <span className="cs-detail-lbl">{t('stats.critChancePct')}</span>
                  <span className="cs-detail-val">{stats.critChancePct}%</span>
                </div>
                <div className="cs-detail-row">
                  <span className="cs-detail-lbl">{t('stats.attackSpeedPct')}</span>
                  <span className="cs-detail-val">+{stats.attackSpeedPct}%</span>
                </div>
                <div className="cs-detail-row">
                  <span className="cs-detail-lbl">{t('stats.castSpeedPct')}</span>
                  <span className="cs-detail-val">+{stats.castSpeedPct}%</span>
                </div>
                <div className="cs-detail-row">
                  <span className="cs-detail-lbl">{t('stats.accuracy')}</span>
                  <span className="cs-detail-val">
                    {stats.accuracy}
                    {renderStatDelta(stats.accuracy, baseStats.accuracy)}
                  </span>
                </div>
              </div>

              <div className="cs-detail-group">
                <h3>{t('characterSheet.configSection')}</h3>
                <div className="cs-detail-row">
                  <label className="cs-detail-lbl" htmlFor="cs-enemy-tier">
                    {t('characterSheet.enemyTier')}
                  </label>
                  <select
                    id="cs-enemy-tier"
                    className="cs-config-select"
                    value={build.config?.enemyIsBoss ?? 'None'}
                    onChange={(e) =>
                      updateBuildConfig({ enemyIsBoss: e.target.value as EnemyBossTier })
                    }
                  >
                    <option value="None">{t('characterSheet.enemyNone')}</option>
                    <option value="Boss">{t('characterSheet.enemyBoss')}</option>
                    <option value="Pinnacle">{t('characterSheet.enemyPinnacle')}</option>
                    <option value="Uber">{t('characterSheet.enemyUber')}</option>
                  </select>
                </div>
                <div className="cs-detail-row">
                  <label className="cs-detail-lbl" htmlFor="cs-res-penalty">
                    {t('characterSheet.resPenalty')}
                  </label>
                  <select
                    id="cs-res-penalty"
                    className="cs-config-select"
                    value={build.config?.resistancePenalty ?? 0}
                    onChange={(e) =>
                      updateBuildConfig({ resistancePenalty: Number(e.target.value) })
                    }
                  >
                    <option value={0}>0%</option>
                    <option value={-10}>-10% (Act 2)</option>
                    <option value={-20}>-20% (Act 3)</option>
                    <option value={-30}>-30% (Act 4)</option>
                    <option value={-40}>-40% (Act 5)</option>
                    <option value={-50}>-50% (Act 6)</option>
                    <option value={-60}>-60% (Endgame)</option>
                  </select>
                </div>
                <div className="cs-config-toggles">
                  <label className="cs-config-check">
                    <input
                      type="checkbox"
                      checked={Boolean(build.config?.buffOnslaught)}
                      onChange={(e) => updateBuildConfig({ buffOnslaught: e.target.checked })}
                    />
                    <span>{t('characterSheet.buffOnslaught')}</span>
                  </label>
                  <label className="cs-config-check">
                    <input
                      type="checkbox"
                      checked={Boolean(build.config?.buffArcaneSurge)}
                      onChange={(e) => updateBuildConfig({ buffArcaneSurge: e.target.checked })}
                    />
                    <span>{t('characterSheet.buffArcaneSurge')}</span>
                  </label>
                  <label className="cs-config-check">
                    <input
                      type="checkbox"
                      checked={Boolean(build.config?.conditionEnemyShocked)}
                      onChange={(e) =>
                        updateBuildConfig({ conditionEnemyShocked: e.target.checked })
                      }
                    />
                    <span>{t('characterSheet.enemyShocked')}</span>
                  </label>
                </div>
              </div>
            </section>
          </>
        )}

        {activeTab === 'items' && (
          <section className="cs-items-list">
            {EQUIP_SLOTS.map((slot) => {
              const item = effectiveEquipment[slot];
              const isSim = Boolean(testOverrides[slot]);
              return (
                <div
                  key={slot}
                  className={`cs-item-card ${isSim ? 'sim' : ''} ${onSelectSlot ? 'clickable' : ''}`}
                  onClick={() => onSelectSlot?.(slot)}
                >
                  <div className="cs-item-card-top">
                    <div className="cs-item-icon-box">
                      {item ? <ItemIcon item={item} size={28} /> : <Swords size={16} />}
                    </div>
                    <div className="cs-item-meta">
                      <div className="cs-item-slot-row">
                        <span className="cs-item-slot">{slot}</span>
                        {isSim && (
                          <span className="cs-item-sim-badge">
                            {t('characterSheet.itemsTab.simulatedTag')}
                          </span>
                        )}
                      </div>
                      {item ? (
                        <>
                          <div className={`cs-item-name rarity-${item.rarity.toLowerCase()}`}>
                            {item.name}
                          </div>
                          <div className="cs-item-base">
                            {item.baseType}
                            {item.weapon ? ` • ${item.weapon.totalDps} DPS` : ''}
                            {` • ${t('characterSheet.itemsTab.modCount', { count: item.mods.length })}`}
                          </div>
                        </>
                      ) : (
                        <div className="cs-item-empty">
                          {t('characterSheet.itemsTab.emptySlot')}
                        </div>
                      )}
                    </div>
                  </div>
                  {item && item.mods.length > 0 && (
                    <ul className="cs-item-mods">
                      {item.mods.slice(0, 4).map((m, idx) => (
                        <li key={idx}>{m.text}</li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </section>
        )}

        {activeTab === 'tree' && (
          <section className="cs-tree-tab">
            <div className="cs-detail-group">
              <div className="cs-detail-head-row">
                <h3>{t('characterSheet.passivesSection')}</h3>
                <button type="button" className="cs-tree-link" onClick={onOpenSkillTree}>
                  <GitFork size={12} />
                  {t('characterSheet.treeTab.openTreeBtn')}
                </button>
              </div>
              <div className="cs-detail-row">
                <span className="cs-detail-lbl">{t('characterSheet.treeTab.pointsAllocated')}</span>
                <span className="cs-detail-val">{treeSummary?.pointsUsed ?? derived.passiveCount}</span>
              </div>
              <div className="cs-detail-row">
                <span className="cs-detail-lbl">{t('characterSheet.ascendancy')}</span>
                <span className="cs-detail-val">
                  {build.ascendancy && build.ascendancy !== 'None'
                    ? build.ascendancy
                    : t('characterSheet.none')}
                </span>
              </div>
              {treeSummary && (
                <div className="cs-detail-row">
                  <span className="cs-detail-lbl">{t('characterSheet.treeTab.treeAttributes')}</span>
                  <span className="cs-detail-val">
                    {treeSummary.str} STR / {treeSummary.dex} DEX / {treeSummary.int} INT
                  </span>
                </div>
              )}
            </div>

            {treeSummary && treeSummary.stats.length > 0 ? (
              <div className="cs-detail-group">
                <h3>{t('characterSheet.treeTab.allocatedEffects')}</h3>
                <ul className="cs-tree-stats-list">
                  {treeSummary.stats.map((line, idx) => (
                    <li key={idx}>{line}</li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="empty-state">{t('characterSheet.treeTab.noTreeData')}</div>
            )}
          </section>
        )}

        {activeTab === 'skills' && <SkillsTab />}
      </div>
    </div>
  );
}
