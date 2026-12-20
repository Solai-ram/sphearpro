import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CreditCard } from 'lucide-react';
import { fetchApi } from '../../lib/api';
import { useAuth } from '../../auth/AuthContext';
import {
  type SubscriptionPaymentRow,
  formatDate,
  formatPaise,
  statusLabel,
} from './types';
import {
  EmptyState,
  PageHeader,
  StatusBadge,
  TableSkeleton,
  inferStatusTone,
} from '../../components/ui';

export function SubscriptionPaymentsPage() {
  const { hasRole } = useAuth();
  const [rows, setRows] = useState<SubscriptionPaymentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const isAdmin = hasRole('ADMIN', 'CLINIC_ADMIN');

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    (async () => {
      try {
        const data = await fetchApi<SubscriptionPaymentRow[]>('/subscription/payments');
        if (!cancelled) setRows(data);
      } catch (e: any) {
        if (!cancelled) setError(e?.message || 'Failed to load payments');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isAdmin]);

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-lg py-16 text-center text-sm text-[var(--muted)]">
        Admin only.{' '}
        <Link to="/dashboard" className="underline">
          Dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl py-6 px-1 space-y-6">
      <PageHeader
        title="Subscription payments"
        subtitle="SaaS charges only — not patient clinic invoices."
        icon={<CreditCard className="w-6 h-6 text-indigo-600" />}
        backTo="/subscription"
      />

      {loading && <TableSkeleton rows={5} cols={5} />}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {!loading && !error && (
        <div className="card overflow-x-auto">
          {rows.length === 0 ? (
            <EmptyState
              icon={<CreditCard className="w-5 h-5" />}
              title="No SaaS payments yet"
              description="Payments for your clinic subscription plan will appear here."
            />
          ) : (
            <table className="min-w-full text-left text-sm tabular-nums">
              <thead className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-xs uppercase tracking-wide text-[var(--muted)]">
                <tr>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Amount</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Provider payment</th>
                  <th className="px-4 py-3 font-medium">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {rows.map((row) => (
                  <tr key={row.id} className="hover:bg-[var(--surface-muted)]/60">
                    <td className="px-4 py-3 text-[var(--muted)]">{formatDate(row.paidAt || row.createdAt)}</td>
                    <td className="px-4 py-3 font-medium text-[var(--text)]">
                      {formatPaise(row.amountPaise, row.currency)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge tone={inferStatusTone(row.status)}>
                        {statusLabel(row.status)}
                      </StatusBadge>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[var(--muted)]">
                      {row.providerPaymentId || '—'}
                    </td>
                    <td className="px-4 py-3 text-[var(--muted)]">{row.failureReason || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
