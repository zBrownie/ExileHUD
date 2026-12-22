import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Search, X } from 'lucide-react';
import { CatalogItemEntry, POE2_ITEM_CATALOG } from '../lib/itemCatalog';
import { EQUIP_SLOTS, EquipSlot } from '../types/poe';
import { ItemIcon } from './ItemIcon';

interface CatalogModalProps {
  onClose: () => void;
  onSelect: (entry: CatalogItemEntry) => void;
}

export function CatalogModal({ onClose, onSelect }: CatalogModalProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [slotFilter, setSlotFilter] = useState<EquipSlot | 'ALL'>('ALL');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return POE2_ITEM_CATALOG.filter((item) => {
      if (slotFilter !== 'ALL' && item.slot !== slotFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.baseType.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [query, slotFilter]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>{t('catalog.title')}</span>
          <button className="icon-btn" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <div className="catalog-filters">
          <div className="search-box">
            <Search size={14} className="search-icon" />
            <input
              type="text"
              placeholder={t('catalog.searchPlaceholder')}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <select
            value={slotFilter}
            onChange={(e) => setSlotFilter(e.target.value as EquipSlot | 'ALL')}
          >
            <option value="ALL">{t('catalog.allSlots')}</option>
            {EQUIP_SLOTS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="catalog-list">
          {filtered.map((entry) => (
            <button
              key={entry.id}
              className="catalog-row"
              onClick={() => onSelect(entry)}
            >
              <div className="catalog-item-main">
                <ItemIcon item={entry} size={32} />
                <div>
                  <div className={`catalog-name rarity-${entry.rarity.toLowerCase()}`}>
                    {entry.name}
                  </div>
                  <div className="catalog-sub">
                    {entry.baseType} • {entry.slot}
                  </div>
                </div>
              </div>
              <div className="catalog-tags">
                {entry.tags.map((tag) => (
                  <span key={tag} className="tag-pill">
                    {tag}
                  </span>
                ))}
              </div>
            </button>
          ))}
          {filtered.length === 0 && (
            <div className="empty-state">{t('catalog.empty')}</div>
          )}
        </div>
      </div>
    </div>
  );
}
