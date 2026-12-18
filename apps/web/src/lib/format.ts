/**
 * Shared display formatting so dates and money look the same on every screen.
 * Locale: India (en-IN). Currency: Indian Rupee (₹) with Indian digit grouping.
 */

function toDate(value?: string | Date | null): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** 15 Dec 2026 */
export function formatDate(value?: string | Date | null, fallback = '—'): string {
  const date = toDate(value);
  if (!date) return fallback;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** 15 Dec 2026, 09:50 pm */
export function formatDateTime(value?: string | Date | null, fallback = '—'): string {
  const date = toDate(value);
  if (!date) return fallback;
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** December 2026 */
export function formatMonthYear(value?: string | Date | null, fallback = '—'): string {
  const date = toDate(value);
  if (!date) return fallback;
  return date.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

/** ₹1,23,456.50 */
export function formatCurrency(value: unknown, maxFractionDigits = 2): string {
  const amount = Number(value ?? 0);
  if (!Number.isFinite(amount)) return '₹0';
  return `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: maxFractionDigits })}`;
}
