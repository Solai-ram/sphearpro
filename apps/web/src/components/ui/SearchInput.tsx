import { useEffect, useRef } from 'react';
import { Search, X } from 'lucide-react';
import { cn } from '../../lib/cn';

export interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  shortcutSlash?: boolean;
  className?: string;
  inputClassName?: string;
  autoFocus?: boolean;
  'aria-label'?: string;
}

export function SearchInput({
  value,
  onChange,
  placeholder = 'Search…',
  shortcutSlash = false,
  className,
  inputClassName,
  autoFocus,
  'aria-label': ariaLabel,
}: SearchInputProps) {
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!shortcutSlash) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (document.activeElement?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || (document.activeElement as HTMLElement)?.isContentEditable) {
        return;
      }
      e.preventDefault();
      ref.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [shortcutSlash]);

  return (
    <div className={cn('relative', className)}>
      <Search
        className="w-4 h-4 pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
        style={{ color: 'var(--muted)' }}
      />
      <input
        ref={ref}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoFocus={autoFocus}
        aria-label={ariaLabel || placeholder}
        className={cn(
          'input pl-9',
          value ? 'pr-8' : shortcutSlash ? 'pr-9' : 'pr-3',
          inputClassName,
        )}
      />
      {value ? (
        <button
          type="button"
          onClick={() => {
            onChange('');
            ref.current?.focus();
          }}
          aria-label="Clear search"
          className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md hover:bg-[var(--surface-muted)]"
          style={{ color: 'var(--muted)' }}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      ) : shortcutSlash ? (
        <kbd
          className="hidden sm:inline-flex items-center justify-center absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[10px] font-mono rounded border"
          style={{
            background: 'var(--surface-muted)',
            borderColor: 'var(--border)',
            color: 'var(--muted)',
          }}
        >
          /
        </kbd>
      ) : null}
    </div>
  );
}

