import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { invoke } from '@tauri-apps/api/core';
import { ArrowLeftRight, Coins, Loader2, RefreshCw, Search, X } from 'lucide-react';
import { getActiveLocale } from '../i18n';
import {
  buildStaticIconLookup,
  computeMarketRatio,
  CurrencyExchangeResult,
  formatRatioNumber,
  isCurrencyMetadata,
  resolveCurrencyItemInfo,
  StaticItemIcon,
} from '../lib/currencyExchange';
import { readTimedCache, writeTimedCache } from '../lib/storage';

interface CurrencyExchangeModalProps {
  onClose: () => void;
}

type FilterMode = 'all' | 'currency_only' | 'with_volume';

const CACHE_STORAGE_KEY = 'exilehud_currency_exchange_cache';
const STATIC_ICONS_CACHE_KEY = 'exilehud_poe2_static_icons_cache';
const COOLDOWN_MS = 10 * 60 * 1000;
const STATIC_ICONS_TTL_MS = 24 * 60 * 60 * 1000;

function loadCachedStaticIcons(): StaticItemIcon[] | null {
  const entry = readTimedCache<StaticItemIcon[]>(STATIC_ICONS_CACHE_KEY, STATIC_ICONS_TTL_MS);
  return entry && Array.isArray(entry.data) ? entry.data : null;
}

function loadCachedExchange(): { fetchedAt: number; data: CurrencyExchangeResult } | null {
  const entry = readTimedCache<CurrencyExchangeResult>(CACHE_STORAGE_KEY);
  if (entry && entry.data && Array.isArray(entry.data.markets)) {
    return { fetchedAt: entry.timestamp, data: entry.data };
  }
  return null;
}

function pickDefaultLeague(markets: CurrencyExchangeResult['markets']): string {
  const leagues = Array.from(new Set(markets.map((m) => m.league))).filter(Boolean);
  if (leagues.length === 0) return 'ALL';
  return (
    leagues.find((l) => l !== 'Standard' && l !== 'Early Access' && !l.startsWith('HC ')) ??
    leagues.find((l) => l === 'Early Access') ??
    leagues[0]
  );
}

function formatCooldownLabel(remainingMs: number): string | null {
  if (remainingMs <= 0) return null;
  const totalSecs = Math.ceil(remainingMs / 1000);
  const mins = Math.floor(totalSecs / 60);
  const secs = totalSecs % 60;
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}

interface CurrencyRefreshButtonProps {
  fetchedAt: number | null;
  loading: boolean;
  onRefresh: () => void;
}

function CurrencyRefreshButton({ fetchedAt, loading, onRefresh }: CurrencyRefreshButtonProps) {
  const { t } = useTranslation();
  const [nowMs, setNowMs] = useState(() => Date.now());

  const remainingMs = fetchedAt ? Math.max(0, COOLDOWN_MS - (nowMs - fetchedAt)) : 0;

  useEffect(() => {
    if (remainingMs <= 0) return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [remainingMs]);

  const cooldownLabel = formatCooldownLabel(remainingMs);

  return (
    <button
      className="btn btn-sm"
      onClick={onRefresh}
      disabled={loading || remainingMs > 0}
      title={
        cooldownLabel
          ? t('currency.cooldownTitle', { cooldown: cooldownLabel })
          : t('currency.refreshTitle')
      }
    >
      {loading ? <Loader2 size={13} className="spin" /> : <RefreshCw size={13} />}
      {cooldownLabel
        ? t('currency.refreshCooldown', { cooldown: cooldownLabel })
        : t('common.refresh')}
    </button>
  );
}

export function CurrencyExchangeModal({ onClose }: CurrencyExchangeModalProps) {
  const { t } = useTranslation();
  const locale = getActiveLocale();
  const [cached] = useState(() => loadCachedExchange());
  const [data, setData] = useState<CurrencyExchangeResult | null>(() => cached?.data ?? null);
  const [staticIcons, setStaticIcons] = useState<StaticItemIcon[]>(
    () => loadCachedStaticIcons() ?? []
  );
  const [fetchedAt, setFetchedAt] = useState<number | null>(() => cached?.fetchedAt ?? null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedLeague, setSelectedLeague] = useState<string>(() =>
    cached ? pickDefaultLeague(cached.data.markets) : 'ALL'
  );
  const [query, setQuery] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('with_volume');
  const [inverted, setInverted] = useState(false);

  async function loadMarkets() {
    const remaining = fetchedAt ? Math.max(0, COOLDOWN_MS - (Date.now() - fetchedAt)) : 0;
    if (remaining > 0) {
      setError(t('currency.cooldownError', { cooldown: formatCooldownLabel(remaining) ?? '' }));
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await invoke<CurrencyExchangeResult>('fetch_currency_exchange', {
        realm: 'poe2',
      });
      const ts = Date.now();
      setData(res);
      setFetchedAt(ts);
      writeTimedCache(CACHE_STORAGE_KEY, res, ts);

      if (selectedLeague === 'ALL') {
        setSelectedLeague(pickDefaultLeague(res.markets));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    // Only fetch automatically on the very first open when no cached data exists
    if (!cached) {
      Promise.resolve().then(async () => {
        if (cancelled) return;
        setLoading(true);
        setError(null);
        try {
          const res = await invoke<CurrencyExchangeResult>('fetch_currency_exchange', {
            realm: 'poe2',
          });
          if (cancelled) return;
          const ts = Date.now();
          setData(res);
          setFetchedAt(ts);
          writeTimedCache(CACHE_STORAGE_KEY, res, ts);
          setSelectedLeague((prev) => (prev === 'ALL' ? pickDefaultLeague(res.markets) : prev));
        } catch (err) {
          if (!cancelled) {
            setError(err instanceof Error ? err.message : String(err));
          }
        } finally {
          if (!cancelled) setLoading(false);
        }
      });
    }

    const cachedIcons = loadCachedStaticIcons();
    if (!cachedIcons) {
      invoke<StaticItemIcon[]>('fetch_poe2_static_items')
        .then((items) => {
          if (!cancelled) {
            setStaticIcons(items);
            writeTimedCache(STATIC_ICONS_CACHE_KEY, items);
          }
        })
        .catch(() => {});
    }

    return () => {
      cancelled = true;
    };
    // Initial fetch runs once on mount based on initial cache presence
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const iconLookup = useMemo(
    () => (staticIcons.length > 0 ? buildStaticIconLookup(staticIcons) : null),
    [staticIcons]
  );

  const leagues = useMemo(() => {
    if (!data) return [];
    return Array.from(new Set(data.markets.map((m) => m.league))).filter(Boolean);
  }, [data]);

  const filteredMarkets = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();

    return data.markets
      .filter((m) => {
        if (m.market_pair.length < 2) return false;
        if (selectedLeague !== 'ALL' && m.league !== selectedLeague) return false;

        const [a, b] = m.market_pair;
        const volA = m.volume_traded[a] ?? 0;
        const volB = m.volume_traded[b] ?? 0;

        if (filterMode === 'with_volume' && volA <= 0 && volB <= 0) return false;
        if (filterMode === 'currency_only' && (!isCurrencyMetadata(a) || !isCurrencyMetadata(b))) {
          return false;
        }

        if (q) {
          const infoA = resolveCurrencyItemInfo(a, iconLookup);
          const infoB = resolveCurrencyItemInfo(b, iconLookup);
          const nameA = infoA.name.toLowerCase();
          const nameB = infoB.name.toLowerCase();
          if (
            !nameA.includes(q) &&
            !nameB.includes(q) &&
            !a.toLowerCase().includes(q) &&
            !b.toLowerCase().includes(q)
          ) {
            return false;
          }
        }
        return true;
      })
      .sort((x, y) => {
        const volX =
          (x.volume_traded[x.market_pair[0]] ?? 0) + (x.volume_traded[x.market_pair[1]] ?? 0);
        const volY =
          (y.volume_traded[y.market_pair[0]] ?? 0) + (y.volume_traded[y.market_pair[1]] ?? 0);
        return volY - volX;
      })
      .slice(0, 150);
  }, [data, selectedLeague, query, filterMode, iconLookup]);

  const snapshotLabel = useMemo(() => {
    if (!data?.hour_id) return null;
    return new Date(data.hour_id * 1000).toLocaleString(locale, {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  }, [data, locale]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Coins size={15} className="accent-gold" />
            {t('currency.title')}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {snapshotLabel && (
              <span style={{ fontSize: 11, opacity: 0.7 }}>
                {t('currency.snapshot', { label: snapshotLabel })}
              </span>
            )}
            <CurrencyRefreshButton
              fetchedAt={fetchedAt}
              loading={loading}
              onRefresh={loadMarkets}
            />
            <button className="icon-btn" onClick={onClose}>
              <X size={15} />
            </button>
          </div>
        </div>

        <div className="catalog-filters" style={{ flexWrap: 'wrap', gap: 8 }}>
          <div className="search-box" style={{ flex: '1 1 220px' }}>
            <Search size={14} className="search-icon" />
            <input
              type="text"
              placeholder={t('currency.searchPlaceholder')}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <select
            value={selectedLeague}
            onChange={(e) => setSelectedLeague(e.target.value)}
            title={t('currency.leagueFilterTitle')}
          >
            <option value="ALL">{t('currency.allLeagues')}</option>
            {leagues.map((lg) => (
              <option key={lg} value={lg}>
                {lg}
              </option>
            ))}
          </select>

          <select
            value={filterMode}
            onChange={(e) => setFilterMode(e.target.value as FilterMode)}
            title={t('currency.pairFilterTitle')}
          >
            <option value="with_volume">{t('currency.withVolume')}</option>
            <option value="currency_only">{t('currency.currencyOnly')}</option>
            <option value="all">{t('currency.allPairs')}</option>
          </select>

          <button
            className="btn btn-sm"
            onClick={() => setInverted((v) => !v)}
            title={t('currency.invertTitle')}
          >
            <ArrowLeftRight size={13} />
            {inverted ? 'Quote → Base' : 'Base → Quote'}
          </button>
        </div>

        {error && (
          <div className="banner error" style={{ marginBottom: 10 }}>
            {error}
          </div>
        )}

        <div className="catalog-list" style={{ maxHeight: '55vh' }}>
          {loading && !data ? (
            <div className="empty-state" style={{ padding: 28 }}>
              <Loader2 size={18} className="spin" /> {t('currency.loadingRates')}
            </div>
          ) : filteredMarkets.length === 0 ? (
            <div className="empty-state" style={{ padding: 24 }}>
              {t('currency.empty')}
            </div>
          ) : (
            filteredMarkets.map((market) => {
              const [rawA, rawB] = market.market_pair;
              const infoA = resolveCurrencyItemInfo(rawA, iconLookup);
              const infoB = resolveCurrencyItemInfo(rawB, iconLookup);
              const { baseToQuote, quoteToBase, volumeBase, volumeQuote } =
                computeMarketRatio(market);

              const leftInfo = inverted ? infoB : infoA;
              const rightInfo = inverted ? infoA : infoB;
              const ratio = inverted ? quoteToBase : baseToQuote;
              const stockA = market.highest_stock[rawA] ?? 0;
              const stockB = market.highest_stock[rawB] ?? 0;

              return (
                <div
                  key={`${market.league}:${market.market_id}`}
                  className="catalog-row"
                  style={{ cursor: 'default', alignItems: 'center' }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div
                      className="catalog-name"
                      style={{
                        fontSize: 13,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        flexWrap: 'wrap',
                      }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        {leftInfo.imageUrl && (
                          <img
                            src={leftInfo.imageUrl}
                            alt={leftInfo.name}
                            width={22}
                            height={22}
                            loading="lazy"
                            style={{ objectFit: 'contain', flexShrink: 0 }}
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                          />
                        )}
                        {leftInfo.name}
                      </span>
                      <span style={{ opacity: 0.55 }}>⇄</span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        {rightInfo.imageUrl && (
                          <img
                            src={rightInfo.imageUrl}
                            alt={rightInfo.name}
                            width={22}
                            height={22}
                            loading="lazy"
                            style={{ objectFit: 'contain', flexShrink: 0 }}
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                          />
                        )}
                        {rightInfo.name}
                      </span>
                    </div>
                    <div className="catalog-meta" style={{ fontSize: 11, opacity: 0.75 }}>
                      {market.league} • Vol: {volumeBase.toLocaleString(locale)} /{' '}
                      {volumeQuote.toLocaleString(locale)} •{' '}
                      {t('currency.stock', { a: stockA, b: stockB })}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <div className="mono" style={{ fontSize: 13, fontWeight: 600 }}>
                      1 {leftInfo.name} = {formatRatioNumber(ratio ?? 0)} {rightInfo.name}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
