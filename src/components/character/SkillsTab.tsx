import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Sparkles, Star, Trash2, X } from 'lucide-react';
import {
  GemCatalog,
  formatGemTags,
  getCachedGemCatalog,
  getGemAttributeTone,
  loadGemCatalog,
  resolveGemCatalogEntry,
  resolveGemIconUrl,
} from '../../lib/gemCatalog';
import { ItemIconsMap, getCachedItemIconsMap, loadItemIconsMap } from '../../lib/itemIcons';
import { buildEffectiveEquipmentSnapshot } from '../../lib/itemSets';
import { SkillDamageBreakdown, calculateSkillDamage } from '../../lib/skillDamageCalculator';
import { useBuildStats, useBuildStore } from '../../stores/useBuildStore';
import { SkillGem, SkillGroup } from '../../types/poe';

function formatDiff(after: number, before: number): string | null {
  const diff = Math.round((after - before) * 10) / 10;
  if (diff === 0) return null;
  return diff > 0 ? `+${diff}` : `${diff}`;
}

export function SkillsTab() {
  const { t } = useTranslation();
  const [itemsMap, setItemsMap] = useState<ItemIconsMap | null>(() => getCachedItemIconsMap());
  const [gemCatalog, setGemCatalog] = useState<GemCatalog | null>(() => getCachedGemCatalog());
  const [selectedGemKey, setSelectedGemKey] = useState<string | null>(null);
  const [pickerTarget, setPickerTarget] = useState<
    { mode: 'active' } | { mode: 'support'; groupId: string } | null
  >(null);
  const [gemSearch, setGemSearch] = useState('');

  const build = useBuildStore((s) => s.build);
  const testOverrides = useBuildStore((s) => s.testOverrides);
  const addSkillGroup = useBuildStore((s) => s.addSkillGroup);
  const removeSkillGroup = useBuildStore((s) => s.removeSkillGroup);
  const setMainSkillGroup = useBuildStore((s) => s.setMainSkillGroup);
  const addSupportGem = useBuildStore((s) => s.addSupportGem);
  const removeSupportGem = useBuildStore((s) => s.removeSupportGem);
  const updateGemLevelQuality = useBuildStore((s) => s.updateGemLevelQuality);
  const { baseStats, previewStats: stats } = useBuildStats();

  useEffect(() => {
    if (!itemsMap) {
      void loadItemIconsMap().then((m) => {
        if (m) setItemsMap(m);
      });
    }
    if (!gemCatalog) {
      void loadGemCatalog().then((c) => {
        if (c) setGemCatalog(c);
      });
    }
  }, [itemsMap, gemCatalog]);

  const skillGroups = useMemo<SkillGroup[]>(() => {
    if (build.skills && build.skills.length > 0) {
      return build.skills;
    }
    if (build.mainSkill) {
      return [
        {
          id: 'legacy-main-skill',
          slotIndex: 1,
          isMainSkill: true,
          enabled: true,
          activeGem: {
            name: build.mainSkill.mainSkill,
            isSupport: false,
            enabled: true,
            socketIndex: 0,
          },
          supports: build.mainSkill.supports.map((name, idx) => ({
            name,
            isSupport: true,
            enabled: true,
            socketIndex: idx,
          })),
        },
      ];
    }
    return [];
  }, [build.skills, build.mainSkill]);

  const pickerOptions = useMemo(() => {
    if (!pickerTarget || !gemCatalog?.gems) return [];
    const wantSupport = pickerTarget.mode === 'support';
    const q = gemSearch.trim().toLowerCase();
    const matches: { name: string; description: string }[] = [];
    for (const [name, entry] of Object.entries(gemCatalog.gems)) {
      if (Boolean(entry.isSupport) !== wantSupport) continue;
      if (q && !name.toLowerCase().includes(q)) continue;
      matches.push({ name, description: entry.description });
      if (matches.length >= 24) break;
    }
    return matches;
  }, [pickerTarget, gemCatalog, gemSearch]);

  const inspectedGem = useMemo<{
    group: SkillGroup;
    gem: SkillGem;
    target: 'active' | number;
  } | null>(() => {
    if (skillGroups.length === 0) return null;
    if (selectedGemKey) {
      for (const group of skillGroups) {
        if (group.activeGem && `${group.id}:active` === selectedGemKey) {
          return { group, gem: group.activeGem, target: 'active' };
        }
        for (let i = 0; i < group.supports.length; i++) {
          if (`${group.id}:sup:${i}` === selectedGemKey) {
            return { group, gem: group.supports[i], target: i };
          }
        }
      }
    }
    const main = skillGroups.find((g) => g.isMainSkill && g.activeGem) ?? skillGroups[0];
    if (main?.activeGem) return { group: main, gem: main.activeGem, target: 'active' };
    if (main?.supports[0]) return { group: main, gem: main.supports[0], target: 0 };
    return null;
  }, [skillGroups, selectedGemKey]);

  const effectiveEquipment = useMemo(
    () => buildEffectiveEquipmentSnapshot(build.equipment, testOverrides),
    [build.equipment, testOverrides]
  );

  const skillDamages = useMemo(() => {
    const map = new Map<
      string,
      { base: SkillDamageBreakdown | null; preview: SkillDamageBreakdown | null }
    >();
    for (const group of skillGroups) {
      const base = calculateSkillDamage(group, build, baseStats, build.equipment, gemCatalog);
      const preview = calculateSkillDamage(
        group,
        build,
        stats,
        effectiveEquipment,
        gemCatalog
      );
      map.set(group.id, { base, preview });
    }
    return map;
  }, [skillGroups, build, baseStats, stats, effectiveEquipment, gemCatalog]);

  return (
    <section className="cs-skills-tab">
      <div className="cs-skills-toolbar">
        <button
          type="button"
          className="cs-add-skill-btn"
          onClick={() => {
            setGemSearch('');
            setPickerTarget((prev) => (prev?.mode === 'active' ? null : { mode: 'active' }));
          }}
        >
          <Plus size={13} />
          <span>{t('characterSheet.skillsTab.addSkillBtn')}</span>
        </button>
      </div>

      {pickerTarget && (
        <div className="cs-gem-picker">
          <div className="cs-gem-picker-head">
            <input
              type="text"
              className="cs-gem-picker-input"
              value={gemSearch}
              onChange={(e) => setGemSearch(e.target.value)}
              placeholder={
                pickerTarget.mode === 'support'
                  ? t('characterSheet.skillsTab.searchSupportPlaceholder')
                  : t('characterSheet.skillsTab.searchSkillPlaceholder')
              }
              autoFocus
            />
            <button
              type="button"
              className="cs-gem-picker-close"
              onClick={() => setPickerTarget(null)}
              aria-label={t('common.close')}
            >
              <X size={13} />
            </button>
          </div>
          <div className="cs-gem-picker-list">
            {pickerOptions.length > 0 ? (
              pickerOptions.map((opt) => {
                const optIcon = resolveGemIconUrl(opt.name, itemsMap);
                return (
                  <button
                    key={opt.name}
                    type="button"
                    className="cs-gem-picker-item"
                    onClick={() => {
                      if (pickerTarget.mode === 'active') {
                        addSkillGroup(opt.name);
                      } else {
                        addSupportGem(pickerTarget.groupId, opt.name);
                      }
                      setPickerTarget(null);
                      setGemSearch('');
                    }}
                  >
                    <span className="cs-gem-picker-icon">
                      {optIcon ? (
                        <img src={optIcon} alt="" className="cs-gem-icon-img" />
                      ) : (
                        <Sparkles size={12} />
                      )}
                    </span>
                    <span className="cs-gem-picker-name">{opt.name}</span>
                  </button>
                );
              })
            ) : (
              <div className="cs-gem-picker-empty">
                {t('characterSheet.skillsTab.noGemMatches')}
              </div>
            )}
          </div>
        </div>
      )}

      {skillGroups.length > 0 ? (
        <>
          <div className="cs-skills-list">
            {skillGroups.map((group) => {
              const active = group.activeGem;
              const activeCatalog = active
                ? resolveGemCatalogEntry(active.name, active.skillId, gemCatalog)
                : null;
              const activeTone = getGemAttributeTone(active?.tags ?? activeCatalog?.tags);
              const activeIcon = active ? resolveGemIconUrl(active.name, itemsMap) : null;
              const totalSupportSlots = Math.max(5, group.supports.length);
              const activeKey = `${group.id}:active`;
              const isActiveSelected =
                inspectedGem?.group.id === group.id && inspectedGem?.gem === active;

              return (
                <div
                  key={group.id}
                  className={`cs-skill-slot-card ${group.isMainSkill ? 'main' : ''} ${
                    !group.enabled ? 'disabled' : ''
                  }`}
                >
                  <div className="cs-skill-slot-head">
                    <span className="cs-skill-slot-idx">
                      {group.label ||
                        group.slot ||
                        t('characterSheet.skillsTab.slotLabel', {
                          index: group.slotIndex,
                        })}
                    </span>
                    <div className="cs-skill-slot-badges">
                      {group.isMainSkill ? (
                        <span className="cs-skill-badge main">
                          {t('characterSheet.skillsTab.mainBadge')}
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="cs-skill-icon-action"
                          title={t('characterSheet.skillsTab.setMainBtn')}
                          onClick={() => setMainSkillGroup(group.id)}
                        >
                          <Star size={11} />
                        </button>
                      )}
                      {!group.enabled && (
                        <span className="cs-skill-badge off">
                          {t('characterSheet.skillsTab.disabledTag')}
                        </span>
                      )}
                      <button
                        type="button"
                        className="cs-skill-icon-action danger"
                        title={t('characterSheet.skillsTab.removeSkillBtn')}
                        onClick={() => removeSkillGroup(group.id)}
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  </div>

                  <div className="cs-skill-sockets-row">
                    {active && (
                      <button
                        type="button"
                        className={`cs-gem-socket active tone-${activeTone} ${
                          isActiveSelected ? 'selected' : ''
                        } ${!active.enabled ? 'off' : ''}`}
                        onClick={() => setSelectedGemKey(activeKey)}
                        title={active.name}
                      >
                        {activeIcon ? (
                          <img
                            src={activeIcon}
                            alt={active.name}
                            className="cs-gem-icon-img"
                            loading="lazy"
                          />
                        ) : (
                          <Sparkles size={16} className="cs-gem-icon-fallback" />
                        )}
                        {active.level !== undefined && (
                          <span className="cs-gem-lvl">{active.level}</span>
                        )}
                      </button>
                    )}

                    <span className="cs-skill-link-bar" aria-hidden="true" />

                    <div className="cs-support-sockets">
                      {Array.from({ length: totalSupportSlots }).map((_, idx) => {
                        const sup = group.supports[idx];
                        if (!sup) {
                          return (
                            <button
                              key={`empty-${idx}`}
                              type="button"
                              className="cs-gem-socket support empty"
                              title={t('characterSheet.skillsTab.addSupportHint')}
                              aria-label={t('characterSheet.skillsTab.emptySocket')}
                              onClick={() => {
                                setGemSearch('');
                                setPickerTarget({ mode: 'support', groupId: group.id });
                              }}
                            >
                              <Plus size={11} className="cs-gem-empty-plus" />
                            </button>
                          );
                        }
                        const supKey = `${group.id}:sup:${idx}`;
                        const supCatalog = resolveGemCatalogEntry(
                          sup.name,
                          sup.skillId,
                          gemCatalog
                        );
                        const supTone = getGemAttributeTone(sup.tags ?? supCatalog?.tags);
                        const supIcon = resolveGemIconUrl(sup.name, itemsMap);
                        const isSupSelected =
                          inspectedGem?.group.id === group.id && inspectedGem?.gem === sup;

                        return (
                          <button
                            key={supKey}
                            type="button"
                            className={`cs-gem-socket support tone-${supTone} ${
                              isSupSelected ? 'selected' : ''
                            } ${!sup.enabled ? 'off' : ''}`}
                            onClick={() => setSelectedGemKey(supKey)}
                            title={sup.name}
                          >
                            {supIcon ? (
                              <img
                                src={supIcon}
                                alt={sup.name}
                                className="cs-gem-icon-img"
                                loading="lazy"
                              />
                            ) : (
                              <Sparkles size={13} className="cs-gem-icon-fallback" />
                            )}
                            {sup.level !== undefined && (
                              <span className="cs-gem-lvl">{sup.level}</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {active && (
                    <div className="cs-skill-slot-title-row">
                      <span className="cs-skill-active-name">{active.name}</span>
                      <div className="cs-skill-dps-wrap">
                        {(() => {
                          const dmg = skillDamages.get(group.id);
                          const prev = dmg?.preview;
                          if (prev?.mode === 'minion') {
                            return (
                              <span className="cs-skill-badge">
                                {t('characterSheet.skillsTab.minionBadge')}
                              </span>
                            );
                          }
                          const prevDps = prev?.totalDps;
                          const baseDps = dmg?.base?.totalDps;
                          if (prevDps === undefined || prevDps <= 0) return null;
                          const diffText =
                            baseDps !== undefined ? formatDiff(prevDps, baseDps) : null;
                          const isPos = baseDps !== undefined && prevDps > baseDps;
                          return (
                            <span className="cs-skill-dps-pill">
                              {Math.round(prevDps).toLocaleString()} DPS
                              {diffText && (
                                <span className={`cs-delta ${isPos ? 'pos' : 'neg'}`}>
                                  {diffText}
                                </span>
                              )}
                            </span>
                          );
                        })()}
                        <span className="cs-skill-sup-count">
                          {t('characterSheet.skillsTab.supportCountLabel', {
                            count: group.supports.filter((s) => s.enabled).length,
                          })}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {inspectedGem && (() => {
            const { group, gem, target } = inspectedGem;
            const entry = resolveGemCatalogEntry(gem.name, gem.skillId, gemCatalog);
            const iconUrl = resolveGemIconUrl(gem.name, itemsMap);
            const tone = getGemAttributeTone(gem.tags ?? entry?.tags);
            const tags = formatGemTags(gem.tags ?? entry?.tags);
            const description =
              gem.description?.trim() ||
              entry?.description?.trim() ||
              t('characterSheet.skillsTab.noDescription');
            const dmgPair = skillDamages.get(group.id);
            const dmgPreview = dmgPair?.preview;
            const dmgBase = dmgPair?.base;
            const dpsDiff =
              dmgPreview && dmgBase ? formatDiff(dmgPreview.totalDps, dmgBase.totalDps) : null;

            return (
              <div className={`cs-gem-inspector tone-${tone}`}>
                <div className="cs-gem-inspector-head">
                  <div className={`cs-gem-inspector-icon tone-${tone}`}>
                    {iconUrl ? (
                      <img src={iconUrl} alt={gem.name} className="cs-gem-icon-img" />
                    ) : (
                      <Sparkles size={18} />
                    )}
                  </div>
                  <div className="cs-gem-inspector-title">
                    <div className="cs-gem-inspector-name">{gem.name}</div>
                    <div className="cs-gem-inspector-meta">
                      <span>
                        {gem.isSupport
                          ? t('characterSheet.skillsTab.supportGem')
                          : t('characterSheet.skillsTab.activeGem')}
                      </span>
                      {gem.cost && <span>{` • ${gem.cost}`}</span>}
                    </div>
                  </div>
                  {typeof target === 'number' && (
                    <button
                      type="button"
                      className="cs-skill-icon-action danger"
                      title={t('characterSheet.skillsTab.removeSupportBtn')}
                      onClick={() => {
                        removeSupportGem(group.id, target);
                        setSelectedGemKey(`${group.id}:active`);
                      }}
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>

                <div className="cs-gem-lvl-controls">
                  <label className="cs-gem-lvl-field">
                    <span>{t('characterSheet.skillsTab.levelLabel')}</span>
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={gem.level ?? 1}
                      onChange={(e) =>
                        updateGemLevelQuality(
                          group.id,
                          target,
                          Number(e.target.value),
                          gem.quality ?? 0
                        )
                      }
                    />
                  </label>
                  <label className="cs-gem-lvl-field">
                    <span>{t('characterSheet.skillsTab.qualityLabel')}</span>
                    <input
                      type="number"
                      min={0}
                      max={30}
                      value={gem.quality ?? 0}
                      onChange={(e) =>
                        updateGemLevelQuality(
                          group.id,
                          target,
                          gem.level ?? 1,
                          Number(e.target.value)
                        )
                      }
                    />
                  </label>
                </div>

                {tags.length > 0 && (
                  <div className="cs-gem-tags">
                    {tags.slice(0, 6).map((tag) => (
                      <span key={tag} className="cs-gem-tag">
                        {tag}
                      </span>
                    ))}
                  </div>
                )}

                <p className="cs-gem-desc">{description}</p>

                {!gem.isSupport && dmgPreview && dmgPreview.hasBaseData && dmgPreview.mode !== 'minion' && (
                  <div className="cs-skill-dmg-box">
                    <div className="cs-skill-dmg-grid">
                      <div className="cs-skill-dmg-cell">
                        <span className="cs-skill-dmg-lbl">
                          {dmgPreview.mode === 'dot'
                            ? t('characterSheet.skillsTab.estimatedDotDps')
                            : t('characterSheet.skillsTab.estimatedDps')}
                        </span>
                        <span className="cs-skill-dmg-val gold">
                          {Math.round(dmgPreview.totalDps).toLocaleString()}
                          {dpsDiff && dmgBase && (
                            <span
                              className={`cs-delta ${
                                dmgPreview.totalDps > dmgBase.totalDps ? 'pos' : 'neg'
                              }`}
                            >
                              {dpsDiff}
                            </span>
                          )}
                        </span>
                      </div>
                      {dmgPreview.mode !== 'dot' && (
                        <>
                          <div className="cs-skill-dmg-cell">
                            <span className="cs-skill-dmg-lbl">
                              {t('characterSheet.skillsTab.avgHit')}
                            </span>
                            <span className="cs-skill-dmg-val">
                              {Math.round(dmgPreview.avgHit).toLocaleString()}
                            </span>
                          </div>
                          <div className="cs-skill-dmg-cell">
                            <span className="cs-skill-dmg-lbl">
                              {t('characterSheet.skillsTab.hitsPerSec')}
                            </span>
                            <span className="cs-skill-dmg-val">{dmgPreview.hitsPerSecond}/s</span>
                          </div>
                          <div className="cs-skill-dmg-cell">
                            <span className="cs-skill-dmg-lbl">
                              {t('characterSheet.skillsTab.critSummary')}
                            </span>
                            <span className="cs-skill-dmg-val">
                              {dmgPreview.critChancePct}% ({dmgPreview.critMultiplierPct}%)
                            </span>
                          </div>
                        </>
                      )}
                    </div>
                    <div className="cs-skill-dmg-formula">
                      {t('characterSheet.skillsTab.scalingSummary', {
                        inc: dmgPreview.increasedPct,
                        more: dmgPreview.moreMultiplier,
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </>
      ) : (
        <div className="empty-state">{t('characterSheet.skillsTab.noSkillsHint')}</div>
      )}
    </section>
  );
}
