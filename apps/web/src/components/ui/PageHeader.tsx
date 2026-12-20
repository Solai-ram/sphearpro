import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { cn } from '../../lib/cn';

export type BreadcrumbItem = {
  label: string;
  to?: string;
};

export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  badge?: ReactNode;
  breadcrumbs?: BreadcrumbItem[];
  backTo?: string;
  onBack?: () => void;
  actions?: ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  subtitle,
  icon,
  badge,
  breadcrumbs,
  backTo,
  onBack,
  actions,
  className,
}: PageHeaderProps) {
  return (
    <header className={cn('flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between', className)}>
      <div className="min-w-0 space-y-1">
        {breadcrumbs && breadcrumbs.length > 0 && (
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-xs" style={{ color: 'var(--muted)' }}>
            {breadcrumbs.map((crumb, idx) => (
              <span key={`${crumb.label}-${idx}`} className="inline-flex items-center gap-1">
                {idx > 0 && <ChevronRight className="w-3 h-3 opacity-60" />}
                {crumb.to ? (
                  <Link to={crumb.to} className="hover:underline" style={{ color: 'var(--muted)' }}>
                    {crumb.label}
                  </Link>
                ) : (
                  <span className="font-medium" style={{ color: 'var(--text)' }}>
                    {crumb.label}
                  </span>
                )}
              </span>
            ))}
          </nav>
        )}

        <div className="flex items-center gap-2.5 min-w-0">
          {backTo ? (
            <Link
              to={backTo}
              aria-label="Go back"
              className="p-1.5 -ml-1.5 rounded-lg transition-colors shrink-0 hover:bg-[var(--surface-muted)]"
              style={{ color: 'var(--muted)' }}
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
          ) : onBack ? (
            <button
              type="button"
              onClick={onBack}
              aria-label="Go back"
              className="p-1.5 -ml-1.5 rounded-lg transition-colors shrink-0 hover:bg-[var(--surface-muted)]"
              style={{ color: 'var(--muted)' }}
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          ) : null}

          {icon && (
            <span
              className="h-8 w-8 rounded-lg inline-flex items-center justify-center shrink-0"
              style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}
            >
              {icon}
            </span>
          )}

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-semibold tracking-tight truncate" style={{ color: 'var(--text)' }}>
                {title}
              </h1>
              {badge}
            </div>
            {subtitle && (
              <p className="text-xs sm:text-[13px] leading-snug mt-0.5" style={{ color: 'var(--muted)' }}>
                {subtitle}
              </p>
            )}
          </div>
        </div>
      </div>

      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0 sm:pt-0.5">
          {actions}
        </div>
      )}
    </header>
  );
}

