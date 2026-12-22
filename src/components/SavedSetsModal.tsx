import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ArrowDownUp,
  Bookmark,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Search,
  Swords,
  Trash2,
  X,
} from 'lucide-react';
import { getActiveLocale } from '../i18n';
import { EQUIP_SLOTS, EquipSlot, SavedItemSet } from '../types/poe';
import { useBuildStore } from '../stores/useBuildStore';
import { ItemDetails } from './ItemDetails';
import { ItemIcon } from './ItemIcon';

interface SavedSetsModalProps {
  onClose: () => void;
  onLoadToCompare: (set: SavedItemSet) => void;
  onApplyAsBase: (set: SavedItemSet) => void;
}

export function SavedSetsModal({
  onClose,
  onLoadToCompare,
  onApplyAsBase,
}: SavedSetsModalProps) {
  const { t } = useTranslation();
  const locale = getActiveLocale();
  const sets = useBuildStore((s) => s.savedSets);
  const deleteSavedSet = useBuildStore((s) => s.deleteSavedSet);
  const [query, setQuery] = useState('');
  const [newestFirst, setNewestFirst] = useState(true);
  const [expandedSetId, setExpandedSetId] = useState<string | null>(
    () => sets[0]?.id ?? null
  );
  const [selectedInspectSlot, setSelectedInspectSlot] = useState<EquipSlot | null>(null);

  const filteredSets = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = sets.filter((s) => {
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.buildName.toLowerCase().includes(q) ||
        Object.values(s.items).some((it) => it?.name.toLowerCase().includes(q))
      );
    });
    return [...list].sort((a, b) => (newestFirst ? b.savedAt - a.savedAt : a.savedAt - b.savedAt));
  }, [sets, query, newestFirst]);

  function handleDelete(id: string) {
    deleteSavedSet(id);
    if (expandedSetId === id) {
      const remaining = sets.filter((s) => s.id !== id);
      setExpandedSetId(remaining[0]?.id ?? null);
      setSelectedInspectSlot(null);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Bookmark size={15} className="accent-gold" />
            {t('savedSets.title')}
          </span>
          <button className="icon-btn" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <div className="catalog-filters" style={{ gap: 8 }}>
          <div className="search-box" style={{ flex: 1 }}>
            <Search size={14} className="search-icon" />
            <input
              type="text"
              placeholder={t('savedSets.searchPlaceholder')}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <button
            className="btn btn-sm"
            onClick={() => setNewestFirst((v) => !v)}
            title={t('savedSets.sortTitle')}
          >
            <ArrowDownUp size={13} />
            {newestFirst ? t('savedSets.newestFirst') : t('savedSets.oldestFirst')}
          </button>
        </div>

        <div className="catalog-list" style={{ maxHeight: '58vh' }}>
          {filteredSets.length === 0 ? (
            <div className="empty-state" style={{ padding: 28 }}>
              {t('savedSets.empty')}
            </div>
          ) : (
            filteredSets.map((set) => {
              const isExpanded = expandedSetId === set.id;
              const filledSlots = EQUIP_SLOTS.filter((slot) => Boolean(set.items[slot]));
              const activeSlot =
                selectedInspectSlot && set.items[selectedInspectSlot]
                  ? selectedInspectSlot
                  : (filledSlots[0] ?? null);
              const inspectedItem = activeSlot ? set.items[activeSlot] : null;
              const formattedDate = new Date(set.savedAt).toLocaleString(locale, {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              });

              return (
                <div
                  key={set.id}
                  style={{
                    border: '1px solid var(--border-subtle, rgba(255,255,255,0.1))',
                    borderRadius: 8,
                    padding: '10px 12px',
                    marginBottom: 8,
                    background: 'rgba(255,255,255,0.02)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      flexWrap: 'wrap',
                    }}
                  >
                    <button
                      className="btn btn-ghost btn-sm"
                      style={{
                        padding: 0,
                        justifyContent: 'flex-start',
                        textAlign: 'left',
                        gap: 6,
                      }}
                      onClick={() => {
                        setExpandedSetId(isExpanded ? null : set.id);
                        setSelectedInspectSlot(null);
                      }}
                    >
                      {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                      <strong style={{ fontSize: 13.5 }}>{set.name}</strong>
                    </button>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <button
                        className="btn btn-sm"
                        onClick={() => onLoadToCompare(set)}
                        title={t('savedSets.compareTitle')}
                      >
                        <Swords size={12} /> {t('savedSets.compare')}
                      </button>
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={() => onApplyAsBase(set)}
                        title={t('savedSets.applyAsBaseTitle')}
                      >
                        <Check size={12} /> {t('savedSets.applyAsBase')}
                      </button>
                      <button
                        className="icon-btn"
                        onClick={() => handleDelete(set.id)}
                        title={t('savedSets.deleteTitle')}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                      flexWrap: 'wrap',
                      marginTop: 6,
                      fontSize: 11.5,
                      opacity: 0.78,
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <Clock size={11} /> {formattedDate}
                    </span>
                    <span>Build: {set.buildName}</span>
                    <span>{t('common.itemsCount', { count: filledSlots.length })}</span>
                    <span className="mono">
                      Life {set.statsSnapshot.life} • ES {set.statsSnapshot.energyShield} • DPS{' '}
                      {set.statsSnapshot.weaponDps}
                    </span>
                  </div>

                  {filledSlots.length > 0 && (
                    <div className="saved-set-icons">
                      {filledSlots.map((slot) => {
                        const item = set.items[slot]!;
                        return (
                          <button
                            key={slot}
                            type="button"
                            className={`saved-set-icon-btn ${
                              isExpanded && activeSlot === slot ? 'active' : ''
                            }`}
                            title={`${slot}: ${item.name}`}
                            onClick={() => {
                              setExpandedSetId(set.id);
                              setSelectedInspectSlot(slot);
                            }}
                          >
                            <ItemIcon item={item} size={26} title={`${slot}: ${item.name}`} />
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {isExpanded && (
                    <div style={{ marginTop: 10 }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                        {filledSlots.map((slot) => {
                          const item = set.items[slot]!;
                          const active = activeSlot === slot;
                          return (
                            <button
                              key={slot}
                              className={`btn btn-sm ${active ? 'btn-primary' : ''}`}
                              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                              onClick={() => setSelectedInspectSlot(slot)}
                            >
                              <ItemIcon item={item} size={18} />
                              <span>
                                {slot}: {item.name}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      {inspectedItem && <ItemDetails item={inspectedItem} />}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
