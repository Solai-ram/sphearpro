import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Loader2, MapPin, X } from 'lucide-react';
import {
  INDIAN_CITIES,
  loadAllIndiaIndex,
  lookupCityRemote,
  searchCitiesLocal,
  searchIndiaPostRemote,
  type CityLocationInfo,
} from '../lib/indianCities';

type CityAutocompleteProps = {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  onSelectLocation: (loc: CityLocationInfo) => void;
  placeholder?: string;
  className?: string;
};

export function CityAutocomplete({
  id = 'city',
  value,
  onChange,
  onSelectLocation,
  placeholder = 'Search any city or town in India…',
  className = 'input',
}: CityAutocompleteProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const [remoteOptions, setRemoteOptions] = useState<CityLocationInfo[]>([]);
  const [loadingRemote, setLoadingRemote] = useState(false);
  const [indexReady, setIndexReady] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!open || indexReady) return;
    let active = true;
    void loadAllIndiaIndex().then(() => {
      if (active) setIndexReady(true);
    });
    return () => {
      active = false;
    };
  }, [open, indexReady]);

  const updateDirection = () => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    setOpenUpward(spaceBelow < 260 && rect.top > 260);
  };

  const localOptions = value.trim() ? searchCitiesLocal(value, 20) : INDIAN_CITIES.slice(0, 20);

  // Merge local + remote India Post results without duplicates
  const mergedOptions = (() => {
    const seen = new Set<string>();
    const combined: CityLocationInfo[] = [];
    for (const item of [...localOptions, ...remoteOptions]) {
      const key = `${item.city.toLowerCase()}|${item.state.toLowerCase()}|${item.pincode}`;
      if (!seen.has(key)) {
        seen.add(key);
        combined.push(item);
      }
      if (combined.length >= 25) break;
    }
    return combined;
  })();

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const q = value.trim();
    if (!open || q.length < 3) {
      setRemoteOptions([]);
      setLoadingRemote(false);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoadingRemote(true);
      const list = await searchIndiaPostRemote(q, controller.signal);
      if (!controller.signal.aborted) {
        setRemoteOptions(list);
        setLoadingRemote(false);
      }
    }, 280);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [value, open]);

  const handlePick = async (item: CityLocationInfo) => {
    setOpen(false);
    onSelectLocation(item);

    // If a city from the all-India list lacks district/pincode, enrich it immediately via India Post
    if (!item.district || !item.pincode) {
      setLoadingRemote(true);
      const enriched = await lookupCityRemote(item.city);
      setLoadingRemote(false);
      if (enriched) {
        onSelectLocation({
          city: item.city,
          district: enriched.district || item.district || item.city,
          state: item.state || enriched.state,
          pincode: enriched.pincode || item.pincode,
        });
      }
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <div className="relative">
        <MapPin className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          id={id}
          type="text"
          autoComplete="off"
          className={`${className} pl-9 pr-14`}
          value={value}
          placeholder={placeholder}
          onFocus={() => {
            updateDirection();
            setOpen(true);
            setActiveIndex(0);
          }}
          onChange={(e) => {
            onChange(e.target.value);
            updateDirection();
            setOpen(true);
            setActiveIndex(0);
          }}
          onKeyDown={(e) => {
            if (!open && (e.key === 'ArrowDown' || e.key === 'Enter')) {
              updateDirection();
              setOpen(true);
              return;
            }
            if (!open) return;
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActiveIndex((prev) => Math.min(prev + 1, Math.max(0, mergedOptions.length - 1)));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActiveIndex((prev) => Math.max(prev - 1, 0));
            } else if (e.key === 'Enter' && mergedOptions[activeIndex]) {
              e.preventDefault();
              void handlePick(mergedOptions[activeIndex]);
            } else if (e.key === 'Escape') {
              setOpen(false);
            }
          }}
        />
        <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
          {loadingRemote && <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />}
          {value && (
            <button
              type="button"
              onClick={() => {
                onChange('');
                onSelectLocation({ city: '', district: '', state: '', pincode: '' });
                setOpen(true);
              }}
              className="p-0.5 rounded text-gray-400 hover:text-gray-600 hover:bg-gray-100"
              aria-label="Clear city"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (!open) updateDirection();
              setOpen((prev) => !prev);
            }}
            className="p-0.5 rounded text-gray-400 hover:text-gray-600"
            aria-label="Toggle city list"
          >
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
          </button>
        </div>
      </div>

      {open && (
        <div
          className={`absolute left-0 right-0 z-30 rounded-xl border overflow-hidden ui-scale-in ${
            openUpward ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
          }`}
          style={{
            background: 'var(--surface)',
            borderColor: 'var(--border)',
            boxShadow: 'var(--shadow-lg)',
          }}
        >
          <div
            className="px-3 py-1.5 border-b flex items-center justify-between text-[11px]"
            style={{ background: 'var(--surface-muted)', borderColor: 'var(--border)', color: 'var(--muted)' }}
          >
            <span>All-India Cities &amp; Towns</span>
            {loadingRemote ? (
              <span className="font-medium" style={{ color: 'var(--primary)' }}>Searching India Post…</span>
            ) : (
              <span className="tnum">{mergedOptions.length} matches</span>
            )}
          </div>
          {mergedOptions.length === 0 ? (
            <div className="px-3 py-4 text-center text-xs" style={{ color: 'var(--muted)' }}>
              {loadingRemote ? 'Searching India Post…' : 'No matching city found. You can enter District, State & Pincode manually.'}
            </div>
          ) : (
            <ul className="max-h-52 overflow-y-auto divide-y" style={{ borderColor: 'var(--border)' }}>
              {mergedOptions.map((item, idx) => (
                <li key={`${item.city}-${item.state}-${item.pincode}-${idx}`}>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      void handlePick(item);
                    }}
                    className="w-full text-left px-3 py-2 flex items-center justify-between gap-2 transition-colors hover:bg-[var(--surface-muted)]"
                    style={{
                      background: idx === activeIndex ? 'var(--primary-soft)' : 'transparent',
                    }}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate" style={{ color: 'var(--text)' }}>{item.city}</p>
                      <p className="text-[11px] truncate" style={{ color: 'var(--muted)' }}>
                        {[item.district, item.state].filter(Boolean).join(', ') || 'India'}
                      </p>
                    </div>
                    {item.pincode && (
                      <span
                        className="shrink-0 font-mono tnum text-[11px] font-medium px-2 py-0.5 rounded-full"
                        style={{ background: 'var(--primary-soft)', color: 'var(--primary-text)' }}
                      >
                        {item.pincode}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

