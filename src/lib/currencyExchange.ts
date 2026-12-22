export interface CurrencyMarket {
  league: string;
  market_id: string;
  market_pair: string[];
  volume_traded: Record<string, number>;
  lowest_stock: Record<string, number>;
  highest_stock: Record<string, number>;
  lowest_ratio: Record<string, number>;
  highest_ratio: Record<string, number>;
}

export interface CurrencyExchangeResult {
  realm: string;
  hour_id: number;
  next_change_id?: number | null;
  markets: CurrencyMarket[];
}

const KNOWN_ITEM_NAMES: Record<string, string> = {
  CurrencyModValues: 'Divine Orb',
  CurrencyAddModToRare: 'Exalted Orb',
  CurrencyRerollRare: 'Chaos Orb',
  CurrencyUpgradeToRare: 'Regal Orb',
  CurrencyUpgradeRandomly: 'Orb of Chance',
  CurrencyUpgradeToMagic: 'Orb of Transmutation',
  CurrencyAddModToMagic: 'Orb of Augmentation',
  CurrencyAddModToMagic3: 'Greater Orb of Augmentation',
  CurrencyConvertToNormal: 'Orb of Scouring',
  CurrencyDuplicate: 'Mirror of Kalandra',
  CurrencyVaal: 'Vaal Orb',
  CurrencyCorrupt: 'Vaal Orb',
  CurrencyGemQuality: "Gemcutter's Prism",
  CurrencyArmourQuality: "Armourer's Scrap",
  CurrencyWeaponQuality: "Blacksmith's Whetstone",
  CurrencyFlaskQuality: "Glassblower's Bauble",
  CurrencyAddEquipmentSocket: "Artificer's Orb",
  CurrencyJewellers: "Jeweller's Orb",
  CurrencyRerollSocketNumbers: "Jeweller's Orb",
  CurrencyUpgradeToRare3: 'Greater Regal Orb',
  CurrencyAddModToRare3: 'Greater Exalted Orb',
  CurrencyRerollRare3: 'Greater Chaos Orb',
  CurrencyAnnul: 'Orb of Annulment',
  CurrencyImprint: 'Orb of Remembrance',
  CurrencyIncursionDoubleCorrupt: 'Double Corrupt (Incursion)',
  CurrencyIncursionExtractAllSocketablesCurrency: 'Extract Socketables (Incursion)',
};

export function formatCurrencyMetadataName(metadataPath: string): string {
  const leaf = metadataPath.split('/').pop() ?? metadataPath;
  if (KNOWN_ITEM_NAMES[leaf]) {
    return KNOWN_ITEM_NAMES[leaf];
  }

  let cleaned = leaf
    .replace(/^Currency/, '')
    .replace(/^SkillGem/, 'Skill Gem ')
    .replace(/^SupportGem/, 'Support Gem ')
    .replace(/^OmenOn/, 'Omen: ')
    .replace(/^Omen/, 'Omen ');

  cleaned = cleaned
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/([A-Za-z])(\d+)/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim();

  return cleaned || leaf;
}

export function isCurrencyMetadata(metadataPath: string): boolean {
  return metadataPath.startsWith('Metadata/Items/Currency/');
}

export interface StaticItemIcon {
  id: string;
  text: string;
  image_url: string;
  file_stem: string;
}

export interface StaticIconLookup {
  byName: Map<string, StaticItemIcon>;
  byFileStem: Map<string, StaticItemIcon>;
}

export function buildStaticIconLookup(items: StaticItemIcon[]): StaticIconLookup {
  const byName = new Map<string, StaticItemIcon>();
  const byFileStem = new Map<string, StaticItemIcon>();

  for (const item of items) {
    const normName = item.text.trim().toLowerCase();
    if (normName && !byName.has(normName)) {
      byName.set(normName, item);
    }

    const stem = item.file_stem.trim().toLowerCase();
    if (stem) {
      const existing = byFileStem.get(stem);
      if (!existing || item.text.length < existing.text.length) {
        byFileStem.set(stem, item);
      }
    }
  }

  return { byName, byFileStem };
}

export function resolveCurrencyItemInfo(
  metadataPath: string,
  lookup: StaticIconLookup | null
): { name: string; imageUrl: string | null } {
  const fallbackName = formatCurrencyMetadataName(metadataPath);
  if (!lookup) {
    return { name: fallbackName, imageUrl: null };
  }

  const byNameMatch = lookup.byName.get(fallbackName.toLowerCase());
  if (byNameMatch) {
    return { name: byNameMatch.text, imageUrl: byNameMatch.image_url };
  }

  const leaf = (metadataPath.split('/').pop() ?? metadataPath).toLowerCase();
  const byStemMatch = lookup.byFileStem.get(leaf);
  if (byStemMatch) {
    return { name: byStemMatch.text, imageUrl: byStemMatch.image_url };
  }

  return { name: fallbackName, imageUrl: null };
}

export function formatRatioNumber(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '—';
  if (value >= 100) return value.toFixed(0);
  if (value >= 10) return value.toFixed(1);
  if (value >= 1) return value.toFixed(2);
  return value.toFixed(3);
}

export function computeMarketRatio(market: CurrencyMarket): {
  baseToQuote: number | null;
  quoteToBase: number | null;
  volumeBase: number;
  volumeQuote: number;
} {
  const [a, b] = market.market_pair;
  if (!a || !b) {
    return { baseToQuote: null, quoteToBase: null, volumeBase: 0, volumeQuote: 0 };
  }

  const volumeBase = market.volume_traded[a] ?? 0;
  const volumeQuote = market.volume_traded[b] ?? 0;

  const lowA = market.lowest_ratio[a] ?? 0;
  const lowB = market.lowest_ratio[b] ?? 0;
  const highA = market.highest_ratio[a] ?? 0;
  const highB = market.highest_ratio[b] ?? 0;

  let baseToQuote: number | null = null;
  let quoteToBase: number | null = null;

  if (lowA > 0 && lowB > 0) {
    baseToQuote = lowB / lowA;
    quoteToBase = lowA / lowB;
  } else if (highA > 0 && highB > 0) {
    baseToQuote = highB / highA;
    quoteToBase = highA / highB;
  } else if (volumeBase > 0 && volumeQuote > 0) {
    baseToQuote = volumeQuote / volumeBase;
    quoteToBase = volumeBase / volumeQuote;
  }

  return { baseToQuote, quoteToBase, volumeBase, volumeQuote };
}
