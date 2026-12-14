import React, { useState, useEffect, useRef } from 'react';
import { Search, Loader2 } from 'lucide-react';
import { useCatalog } from '../../hooks/useCatalog';

/**
 * Autocompletado optimizado sobre public/catalogo.json (miles de ítems).
 * - Debounce de 150ms
 * - Muestra máximo 18 coincidencias por `code` y `description`
 * - Navegación con teclado (↑ ↓ Enter Esc)
 */
export default function CatalogAutocomplete({
  value,
  onChange,
  onSelectItem,
  placeholder = 'Buscar por código o descripción...',
  inputClassName = '',
  maxResults = 18,
  showCodePrimary = true,
}) {
  const { loading, totalCount, search, findByCode } = useCatalog();
  const [isOpen, setIsOpen] = useState(false);
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [results, setResults] = useState([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef(null);

  // Debounce query changes
  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => {
      setDebouncedQuery(value || '');
    }, 150);
    return () => clearTimeout(timer);
  }, [value, isOpen]);

  // Execute optimized search on debounced query
  useEffect(() => {
    if (!isOpen) {
      setResults([]);
      return;
    }
    const q = String(debouncedQuery || '').trim();
    if (!q) {
      setResults([]);
      setActiveIndex(-1);
      return;
    }
    const matches = search(q, maxResults);
    setResults(matches);
    setActiveIndex(matches.length > 0 ? 0 : -1);
  }, [debouncedQuery, isOpen, search, maxResults]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleChoose = (item) => {
    if (onSelectItem) {
      onSelectItem(item);
    } else if (onChange) {
      onChange(showCodePrimary ? item.code : item.description);
    }
    setIsOpen(false);
    setActiveIndex(-1);
  };

  const handleKeyDown = (e) => {
    if (!isOpen || !results.length) {
      if (e.key === 'Enter' && value) {
        const exact = findByCode(value);
        if (exact && onSelectItem) {
          e.preventDefault();
          handleChoose(exact);
        }
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % results.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? results.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0 && results[activeIndex]) {
      e.preventDefault();
      handleChoose(results[activeIndex]);
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  const handleBlur = () => {
    // Si escribió un código exacto sin hacer clic en la lista, sincronizamos descripción
    if (showCodePrimary && value && onSelectItem) {
      const exact = findByCode(value);
      if (exact) {
        onSelectItem(exact);
      }
    }
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <input
        type="text"
        value={value}
        placeholder={placeholder}
        onFocus={() => setIsOpen(true)}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        onChange={(e) => {
          onChange(e.target.value);
          if (!isOpen) setIsOpen(true);
        }}
        className={inputClassName}
        autoComplete="off"
      />

      {isOpen && String(value || '').trim().length > 0 && (
        <div className="absolute left-0 right-0 top-full mt-1.5 z-50 rounded-xl bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden min-w-[280px]">
          <div className="px-3 py-1.5 bg-slate-50 dark:bg-[#0B0F19] border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-[10px] font-semibold text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              {loading ? (
                <>
                  <Loader2 className="w-3 h-3 animate-spin text-emerald-500" />
                  Cargando catálogo...
                </>
              ) : (
                <>
                  <Search className="w-3 h-3 text-emerald-500" />
                  Catálogo ({totalCount.toLocaleString('es-AR')} ítems)
                </>
              )}
            </span>
            {!loading && (
              <span>
                {results.length > 0
                  ? `Mostrando ${results.length} máx.`
                  : 'Sin coincidencias'}
              </span>
            )}
          </div>

          {!loading && results.length > 0 && (
            <ul className="max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
              {results.map((item, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <li key={`${item.code}-${idx}`}>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleChoose(item);
                      }}
                      onMouseEnter={() => setActiveIndex(idx)}
                      className={`w-full px-3 py-2 text-left transition-colors cursor-pointer flex flex-col gap-0.5 ${
                        isActive
                          ? 'bg-emerald-500/15 text-slate-900 dark:text-white'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="tabular-nums text-[11px] font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                          {item.code}
                        </span>
                      </div>
                      <span className="text-xs leading-snug line-clamp-2">
                        {item.description}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {!loading && results.length === 0 && (
            <div className="px-3 py-3 text-xs text-slate-400 text-center">
              No se encontraron productos para &ldquo;{value}&rdquo;. Podés continuar escribiendo manualmente.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
