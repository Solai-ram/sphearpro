import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

export type TabItem<T extends string = string> = {
  id: T;
  label: string;
  icon?: ReactNode;
  count?: number;
  disabled?: boolean;
};

export interface TabsProps<T extends string = string> {
  items: TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  variant?: 'underline' | 'pill';
  className?: string;
}

export function Tabs<T extends string = string>({
  items,
  value,
  onChange,
  variant = 'underline',
  className,
}: TabsProps<T>) {
  if (variant === 'pill') {
    return (
      <div
        role="tablist"
        className={cn(
          'inline-flex items-center gap-1 p-1 rounded-xl overflow-x-auto max-w-full',
          className,
        )}
        style={{ background: 'var(--surface-muted)', border: '1px solid var(--border)' }}
      >
        {items.map((item) => {
          const active = item.id === value;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              disabled={item.disabled}
              onClick={() => onChange(item.id)}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all disabled:opacity-40',
                active ? 'shadow-sm' : 'hover:opacity-90',
              )}
              style={{
                background: active ? 'var(--surface)' : 'transparent',
                color: active ? 'var(--text)' : 'var(--muted)',
              }}
            >
              {item.icon}
              <span>{item.label}</span>
              {typeof item.count === 'number' && (
                <span
                  className="tnum px-1.5 py-0.5 rounded-full text-[10px] font-semibold"
                  style={{
                    background: active ? 'var(--primary-soft)' : 'var(--border)',
                    color: active ? 'var(--primary-text)' : 'var(--muted)',
                  }}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="tablist"
      className={cn('flex items-center gap-1 border-b overflow-x-auto', className)}
      style={{ borderColor: 'var(--border)' }}
    >
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            disabled={item.disabled}
            onClick={() => onChange(item.id)}
            className="relative inline-flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-medium whitespace-nowrap transition-colors disabled:opacity-40"
            style={{ color: active ? 'var(--primary)' : 'var(--muted)' }}
          >
            {item.icon}
            <span>{item.label}</span>
            {typeof item.count === 'number' && (
              <span
                className="tnum px-1.5 py-0.5 rounded-full text-[10px] font-semibold"
                style={{
                  background: active ? 'var(--primary-soft)' : 'var(--surface-muted)',
                  color: active ? 'var(--primary-text)' : 'var(--muted)',
                }}
              >
                {item.count}
              </span>
            )}
            {active && (
              <span
                className="absolute left-0 right-0 bottom-0 h-0.5 rounded-full"
                style={{ background: 'var(--primary)' }}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

