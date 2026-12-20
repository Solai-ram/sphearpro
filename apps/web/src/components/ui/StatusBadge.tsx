import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

export type BadgeTone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'info';

const TONE_MAP: Record<BadgeTone, { bg: string; color: string; border: string; dot: string }> = {
  neutral: {
    bg: 'var(--surface-muted)',
    color: 'var(--text)',
    border: 'var(--border)',
    dot: 'var(--muted)',
  },
  primary: {
    bg: 'var(--primary-soft)',
    color: 'var(--primary-text)',
    border: 'transparent',
    dot: 'var(--primary)',
  },
  success: {
    bg: 'var(--success-soft)',
    color: 'var(--success-text)',
    border: 'transparent',
    dot: 'var(--success)',
  },
  warning: {
    bg: 'var(--warning-soft)',
    color: 'var(--warning-text)',
    border: 'transparent',
    dot: 'var(--warning)',
  },
  danger: {
    bg: 'var(--danger-soft)',
    color: 'var(--danger-text)',
    border: 'transparent',
    dot: 'var(--danger)',
  },
  info: {
    bg: 'var(--info-soft)',
    color: 'var(--info-text)',
    border: 'transparent',
    dot: 'var(--info)',
  },
};

const AUTO_STATUS_TONE: Record<string, BadgeTone> = {
  PAID: 'success',
  VERIFIED: 'success',
  COMPLETED: 'success',
  APPROVED: 'success',
  ACTIVE: 'success',
  PRESENT: 'success',
  DELIVERED: 'success',
  SENT: 'info',
  OPEN: 'info',
  SCHEDULED: 'info',
  CONFIRMED: 'info',
  IN_PROGRESS: 'info',
  PARTIAL: 'warning',
  PARTIALLY_PAID: 'warning',
  PENDING: 'warning',
  SUBMITTED: 'warning',
  LATE: 'warning',
  PAST_DUE: 'warning',
  TRIALING: 'primary',
  RESCHEDULED: 'warning',
  CANCELLED: 'danger',
  FAILED: 'danger',
  REJECTED: 'danger',
  VARIANCE_FLAGGED: 'danger',
  ABSENT: 'danger',
  NO_SHOW: 'danger',
  DISCONTINUED: 'danger',
  EXPIRED: 'danger',
  REFUNDED: 'neutral',
  INACTIVE: 'neutral',
  SUSPENDED: 'danger',
  DRAFT: 'neutral',
};

export function inferStatusTone(status?: string | null): BadgeTone {
  if (!status) return 'neutral';
  return AUTO_STATUS_TONE[status.toUpperCase().replace(/\s+/g, '_')] || 'neutral';
}

export interface StatusBadgeProps {
  children: ReactNode;
  tone?: BadgeTone;
  status?: string;
  dot?: boolean;
  className?: string;
}

export function StatusBadge({
  children,
  tone,
  status,
  dot = false,
  className,
}: StatusBadgeProps) {
  const resolved = tone ?? inferStatusTone(status ?? (typeof children === 'string' ? children : ''));
  const style = TONE_MAP[resolved];

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-4 whitespace-nowrap border',
        className,
      )}
      style={{
        background: style.bg,
        color: style.color,
        borderColor: style.border,
      }}
    >
      {dot && (
        <span
          className="h-1.5 w-1.5 rounded-full shrink-0"
          style={{ background: style.dot }}
        />
      )}
      {children}
    </span>
  );
}

