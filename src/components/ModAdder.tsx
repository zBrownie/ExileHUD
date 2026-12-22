import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import {
  getInitialPoe2Mods,
  loadPoe2TradeStats,
  ModSearchResult,
  Poe2TradeStat,
  searchPoe2Mods,
  validateModAgainstCatalog,
} from '../lib/poe2Mods';

interface ModAdderProps {
  onAddMod: (modText: string) => void;
}

export function ModAdder({ onAddMod }: ModAdderProps) {
  const { t } = useTranslation();
  const [mods, setMods] = useState<Poe2TradeStat[]>(() => getInitialPoe2Mods());
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [validationError, setValidationError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let mounted = true;
    loadPoe2TradeStats().then((loaded) => {
      if (mounted && loaded.length > 0) {
        setMods(loaded);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const results = useMemo(() => searchPoe2Mods(mods, query, 14), [mods, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  function selectTemplate(templateText: string) {
    setQuery(templateText);
    setValidationError(null);
    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (!el) return;
      el.focus();
      const hashIdx = templateText.indexOf('#');
      if (hashIdx >= 0) {
        el.setSelectionRange(hashIdx, hashIdx + 1);
      }
    });
  }

  function applyResult(result: ModSearchResult) {
    if (result.isComplete) {
      onAddMod(result.preview);
      setQuery('');
      setOpen(false);
      setValidationError(null);
    } else {
      selectTemplate(result.preview);
      setOpen(true);
    }
  }

  function handleSubmit() {
    const validated = validateModAgainstCatalog(query, mods);
    if (validated.valid) {
      onAddMod(validated.text);
      setQuery('');
      setOpen(false);
      setValidationError(null);
      return;
    }

    if (open && results[activeIndex]) {
      applyResult(results[activeIndex]);
      return;
    }

    if (query.trim()) {
      setValidationError(t('app.compare.invalidModHint'));
      setOpen(true);
    }
  }

  return (
    <div className="mod-adder-wrap">
      <div className="mod-adder">
        <input
          ref={inputRef}
          type="text"
          placeholder={t('app.compare.addModPlaceholder')}
          value={query}
          onFocus={() => setOpen(true)}
          onBlur={() => {
            setTimeout(() => setOpen(false), 120);
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setValidationError(null);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setOpen(true);
              setActiveIndex((idx) => (results.length > 0 ? (idx + 1) % results.length : 0));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setOpen(true);
              setActiveIndex((idx) =>
                results.length > 0 ? (idx - 1 + results.length) % results.length : 0
              );
            } else if (e.key === 'Escape') {
              setOpen(false);
            } else if (e.key === 'Enter') {
              e.preventDefault();
              handleSubmit();
            }
          }}
        />
        <button className="btn" type="button" onClick={handleSubmit}>
          <Plus size={13} /> {t('common.add')}
        </button>
      </div>

      {validationError && <div className="mod-adder-error">{validationError}</div>}

      {open && results.length > 0 && (
        <div className="mod-suggestions" role="listbox">
          {results.map((res, idx) => (
            <button
              key={res.mod.id}
              type="button"
              role="option"
              aria-selected={idx === activeIndex}
              className={`mod-suggestion-item ${idx === activeIndex ? 'active' : ''}`}
              onMouseDown={(e) => {
                e.preventDefault();
                applyResult(res);
              }}
            >
              <span className="mod-suggestion-text">{res.preview}</span>
              <span className="mod-suggestion-badges">
                {res.calculated && (
                  <span className="mod-badge calc">{t('app.compare.modCalcBadge')}</span>
                )}
                <span className="mod-badge">{res.mod.category}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
