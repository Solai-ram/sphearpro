import type { ReactNode } from 'react';
import { RotateCcw } from 'lucide-react';
import { cn } from '../../lib/cn';

export interface FilterBarProps {
  children: ReactNode;
  actions?: ReactNode;
  onReset?: () => void;
  resetLabel?: string;
  className?: string;
}

export function FilterBar({
  children,
  actions,
  onReset,
  resetLabel = 'Reset',
  className,
}: FilterBarProps) {
  return (
    <div
      className={cn(
        'card p-3 flex flex-col gap-2.5 lg:flex-row lg:items-end lg:justify-between',
        className,
      )}
    >
      <div className="flex-1 flex flex-wrap items-end gap-2.5 min-w-0">{children}</div>
      {(onReset || actions) && (
        <div className="flex items-center gap-2 shrink-0">
          {onReset && (
            <button type="button" onClick={onReset} className="btn-ghost text-xs px-2.5">
              <RotateCcw className="w-3.5 h-3.5 mr-1" />
              {resetLabel}
            </button>
          )}
          {actions}
        </div>
      )}
    </div>
  );
}

