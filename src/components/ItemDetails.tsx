import { useTranslation } from 'react-i18next';
import { Trash2 } from 'lucide-react';
import { extractItemStats } from '../lib/statCalculator';
import { ParsedItem } from '../types/poe';
import { ItemIcon } from './ItemIcon';

interface ItemDetailsProps {
  item: ParsedItem;
  editable?: boolean;
  onRemoveMod?: (index: number) => void;
}

export function ItemDetails({
  item,
  editable = false,
  onRemoveMod,
}: ItemDetailsProps) {
  const { t } = useTranslation();
  const stats = extractItemStats(item);

  return (
    <>
      <div className={`item-head rarity-${item.rarity.toLowerCase()}`}>
        <ItemIcon item={item} size={40} />
        <div className="item-head-text">
          <strong>{item.name}</strong>
          <span>
            {item.baseType !== item.name ? `${item.baseType} • ` : ''}
            {item.weapon ? `${item.weapon.totalDps} DPS` : item.itemClass}
          </span>
        </div>
      </div>

      {(item.weapon ||
        stats.armour > 0 ||
        stats.evasion > 0 ||
        stats.energyShield > 0 ||
        item.spirit > 0) && (
        <div className="item-props">
          {item.weapon && (
            <span>
              Phys {item.weapon.physDps} • Elem {item.weapon.elemDps} • APS{' '}
              {item.weapon.attacksPerSecond}
            </span>
          )}
          {stats.armour > 0 && <span>Armour: {stats.armour}</span>}
          {stats.evasion > 0 && <span>Evasion: {stats.evasion}</span>}
          {stats.energyShield > 0 && <span>ES: {stats.energyShield}</span>}
          {item.spirit > 0 && <span>Spirit: {item.spirit}</span>}
        </div>
      )}

      <div className="mod-list">
        {item.mods.map((mod, idx) => (
          <div key={`${mod.text}-${idx}`} className={`mod-row mod-${mod.type}`}>
            <span>
              {mod.text}
              {mod.type !== 'explicit' && <em className="mod-tag"> ({mod.type})</em>}
            </span>
            {editable && onRemoveMod && (
              <button
                className="mod-del"
                onClick={() => onRemoveMod(idx)}
                title={t('item.removeModTitle')}
              >
                <Trash2 size={12} />
              </button>
            )}
          </div>
        ))}
      </div>
    </>
  );
}
