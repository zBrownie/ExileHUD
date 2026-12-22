import { useTranslation } from 'react-i18next';
import { EquipSlot, ParsedItem } from '../types/poe';
import { ItemIcon } from './ItemIcon';

interface EquipmentPaperdollProps {
  equipment: Partial<Record<EquipSlot, ParsedItem>>;
  testOverrides: Partial<Record<EquipSlot, ParsedItem>>;
  selectedSlot: EquipSlot;
  onSelectSlot: (slot: EquipSlot) => void;
  onRemoveSlot?: (slot: EquipSlot) => void;
  variant?: 'sidebar' | 'overlay';
}

const SLOT_AREA_CLASS: Record<EquipSlot, string> = {
  'Weapon 1': 'pd-slot-weapon1',
  'Weapon 2': 'pd-slot-weapon2',
  Helmet: 'pd-slot-helmet',
  'Body Armour': 'pd-slot-body',
  'Ring 1': 'pd-slot-ring1',
  Amulet: 'pd-slot-amulet',
  'Ring 2': 'pd-slot-ring2',
  Gloves: 'pd-slot-gloves',
  Belt: 'pd-slot-belt',
  Boots: 'pd-slot-boots',
};

const PAPERDOLL_SLOTS: EquipSlot[] = [
  'Weapon 1',
  'Helmet',
  'Weapon 2',
  'Amulet',
  'Body Armour',
  'Ring 1',
  'Ring 2',
  'Gloves',
  'Belt',
  'Boots',
];

function SlotSilhouette({ slot }: { slot: EquipSlot }) {
  switch (slot) {
    case 'Weapon 1':
      return (
        <svg viewBox="0 0 32 64" className="pd-silhouette" aria-hidden="true">
          <path
            d="M16 6l4 8v28l3 4-3 2v9h-8v-9l-3-2 3-4V14l4-8z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          />
        </svg>
      );
    case 'Weapon 2':
      return (
        <svg viewBox="0 0 32 64" className="pd-silhouette" aria-hidden="true">
          <path
            d="M16 12l10 5v15c0 9-4.5 16-10 20-5.5-4-10-11-10-20V17l10-5z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          />
        </svg>
      );
    case 'Helmet':
      return (
        <svg viewBox="0 0 32 32" className="pd-silhouette" aria-hidden="true">
          <path
            d="M8 22V14a8 8 0 0 1 16 0v8l-4 3h-8l-4-3zm8-12v7"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          />
        </svg>
      );
    case 'Body Armour':
      return (
        <svg viewBox="0 0 36 48" className="pd-silhouette" aria-hidden="true">
          <path
            d="M11 6l7 4 7-4 7 6-4 7v21H8V19l-4-7 7-6z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          />
        </svg>
      );
    case 'Gloves':
      return (
        <svg viewBox="0 0 32 32" className="pd-silhouette" aria-hidden="true">
          <path
            d="M10 24V13l2-5h2v7h2V7h2v8h2V9h2v15H10z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
          />
        </svg>
      );
    case 'Boots':
      return (
        <svg viewBox="0 0 32 32" className="pd-silhouette" aria-hidden="true">
          <path
            d="M10 7h7v12l6 3v4H9V7h1z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          />
        </svg>
      );
    case 'Belt':
      return (
        <svg viewBox="0 0 48 24" className="pd-silhouette" aria-hidden="true">
          <rect
            x="5"
            y="7"
            width="38"
            height="10"
            rx="2"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <rect
            x="19"
            y="5"
            width="10"
            height="14"
            rx="1.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          />
        </svg>
      );
    case 'Amulet':
      return (
        <svg viewBox="0 0 28 28" className="pd-silhouette" aria-hidden="true">
          <path
            d="M8 6c0 5 3 8 6 9 3-1 6-4 6-9"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
          />
          <circle cx="14" cy="19" r="4" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case 'Ring 1':
    case 'Ring 2':
      return (
        <svg viewBox="0 0 28 28" className="pd-silhouette" aria-hidden="true">
          <circle cx="14" cy="15" r="6" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M11 8l3-3 3 3-3 2-3-2z" fill="none" stroke="currentColor" strokeWidth="1.3" />
        </svg>
      );
  }
}

export function EquipmentPaperdoll({
  equipment,
  testOverrides,
  selectedSlot,
  onSelectSlot,
  onRemoveSlot,
  variant = 'sidebar',
}: EquipmentPaperdollProps) {
  const { t } = useTranslation();
  const activeItem = testOverrides[selectedSlot] ?? equipment[selectedSlot];

  return (
    <div className={`pd-frame pd-${variant}`}>
      <div className="pd-chamber">
        <div className="pd-grid">
          {PAPERDOLL_SLOTS.map((slot) => {
            const origItem = equipment[slot];
            const overrideItem = testOverrides[slot];
            const displayItem = overrideItem ?? origItem;
            const isActive = selectedSlot === slot;
            const rarityClass = displayItem ? `rarity-${displayItem.rarity.toLowerCase()}` : 'is-empty';

            const tooltipText = displayItem
              ? `${slot}: ${displayItem.name}${overrideItem ? ` (${t('paperdoll.simulated')})` : ''}`
              : `${slot} — ${t('common.empty')}`;

            return (
              <button
                key={slot}
                type="button"
                className={`pd-well ${SLOT_AREA_CLASS[slot]} ${rarityClass} ${
                  isActive ? 'active' : ''
                } ${overrideItem ? 'modified' : ''}`}
                onClick={() => onSelectSlot(slot)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  if (displayItem) {
                    onRemoveSlot?.(slot);
                  }
                }}
                title={tooltipText}
                aria-label={tooltipText}
                aria-pressed={isActive}
              >
                {overrideItem && (
                  <span className="pd-sim-pip" title={t('app.sidebar.tempEdited')} />
                )}

                <div className="pd-well-inner">
                  {displayItem ? (
                    <ItemIcon item={displayItem} frameless />
                  ) : (
                    <SlotSilhouette slot={slot} />
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="pd-footer">
        <span className={`pd-footer-item ${activeItem ? `rarity-${activeItem.rarity.toLowerCase()}` : 'empty'}`}>
          {activeItem ? activeItem.name : t('common.empty')}
        </span>
        <span className="pd-footer-slot">{selectedSlot}</span>
      </div>
    </div>
  );
}
