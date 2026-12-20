import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

export interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  compact?: boolean;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  compact = false,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center',
        compact ? 'py-8 px-4' : 'py-14 px-6',
        className,
      )}
    >
      {icon && (
        <div
          className="h-11 w-11 rounded-2xl inline-flex items-center justify-center mb-3"
          style={{ background: 'var(--surface-muted)', color: 'var(--muted)' }}
        >
          {icon}
        </div>
      )}
      <h3 className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
        {title}
      </h3>
      {description && (
        <p className="mt-1 text-xs max-w-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

