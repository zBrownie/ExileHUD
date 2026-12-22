import { useEffect, useState } from 'react';
import { Package } from 'lucide-react';
import {
  getCachedItemIconsMap,
  ItemIconLookupInput,
  ItemIconsMap,
  loadItemIconsMap,
  resolveItemIconUrl,
} from '../lib/itemIcons';
import { EquipSlot } from '../types/poe';

export function useItemIconsMap(): ItemIconsMap | null {
  const [map, setMap] = useState<ItemIconsMap | null>(() => getCachedItemIconsMap());

  useEffect(() => {
    if (map) return;
    let cancelled = false;
    loadItemIconsMap().then((loaded) => {
      if (!cancelled && loaded) {
        setMap(loaded);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [map]);

  return map;
}

interface ItemIconProps {
  item: ItemIconLookupInput & { slot?: EquipSlot | null };
  size?: number;
  frameless?: boolean;
  className?: string;
  title?: string;
}

export function ItemIcon({
  item,
  size = 24,
  frameless = false,
  className = '',
  title,
}: ItemIconProps) {
  const iconsMap = useItemIconsMap();
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const url = resolveItemIconUrl(item, iconsMap);
  const rarityClass = item.rarity ? `rarity-${item.rarity.toLowerCase()}` : '';
  const showImg = Boolean(url) && url !== failedUrl;

  return (
    <span
      className={`item-icon-frame ${frameless ? 'frameless' : ''} ${rarityClass} ${className}`.trim()}
      style={frameless ? undefined : { width: size, height: size }}
      title={title ?? item.name}
    >
      {showImg ? (
        <img
          src={url!}
          alt={item.name}
          loading="lazy"
          decoding="async"
          onError={() => setFailedUrl(url)}
        />
      ) : (
        <Package size={Math.max(12, Math.round(size * 0.55))} className="item-icon-fallback" />
      )}
    </span>
  );
}
