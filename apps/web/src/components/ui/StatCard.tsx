import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

export type StatTone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'info';

const TONE_STYLES: Record<StatTone, { bg: string; fg: string; value: string }> = {
  neutral: { bg: 'var(--surface-muted)', fg: 'var(--muted)', value: 'var(--text)' },
  primary: { bg: 'var(--primary-soft)', fg: 'var(--primary)', value: 'var(--text)' },
  success: { bg: 'var(--success-soft)', fg: 'var(--success)', value: 'var(--success-text)' },
  warning: { bg: 'var(--warning-soft)', fg: 'var(--warning)', value: 'var(--warning-text)' },
  danger: { bg: 'var(--danger-soft)', fg: 'var(--danger)', value: 'var(--danger-text)' },
  info: { bg: 'var(--info-soft)', fg: 'var(--info)', value: 'var(--info-text)' },
};

export interface StatCardProps {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  delta?: ReactNode;
  icon?: ReactNode;
  tone?: StatTone;
  onClick?: () => void;
  className?: string;
}

export function StatCard({
  label,
  value,
  hint,
  delta,
  icon,
  tone = 'primary',
  onClick,
  className,
}: StatCardProps) {
  const palette = TONE_STYLES[tone];
  const Comp = onClick ? 'button' : 'div';

  return (
    <Comp
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn(
        'card p-3.5 sm:p-4 text-left w-full transition-all',
        onClick && 'hover:border-[var(--primary)] cursor-pointer active:scale-[0.99]',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p
          className="text-[11px] font-medium uppercase tracking-wider truncate"
          style={{ color: 'var(--muted)' }}
        >
          {label}
        </p>
        {icon && (
          <span
            className="h-7 w-7 rounded-lg inline-flex items-center justify-center shrink-0"
            style={{ background: palette.bg, color: palette.fg }}
          >
            {icon}
          </span>
        )}
      </div>

      <div className="mt-1.5 flex items-baseline gap-2 flex-wrap">
        <span
          className="tnum text-xl sm:text-2xl font-bold tracking-tight leading-none"
          style={{ color: tone === 'neutral' || tone === 'primary' ? 'var(--text)' : palette.value }}
        >
          {value}
        </span>
        {delta && <span className="text-[11px] font-medium">{delta}</span>}
      </div>

      {hint && (
        <p className="mt-1 text-[11px] leading-snug truncate" style={{ color: 'var(--muted)' }}>
          {hint}
        </p>
      )}
    </Comp>
  );
}

