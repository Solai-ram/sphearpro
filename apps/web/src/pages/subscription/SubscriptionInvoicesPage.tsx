import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText } from 'lucide-react';
import { fetchApi } from '../../lib/api';
import { useAuth } from '../../auth/AuthContext';
import {
  type SubscriptionInvoiceRow,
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

export function SubscriptionInvoicesPage() {
  const { hasRole } = useAuth();
  const [rows, setRows] = useState<SubscriptionInvoiceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const isAdmin = hasRole('ADMIN', 'CLINIC_ADMIN');

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    (async () => {
      try {
        const data = await fetchApi<SubscriptionInvoiceRow[]>('/subscription/invoices');
        if (!cancelled) setRows(data);
      } catch (e: any) {
        if (!cancelled) setError(e?.message || 'Failed to load invoices');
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
        title="Subscription invoices"
        subtitle="Platform billing documents for your clinic subscription."
        icon={<FileText className="w-6 h-6 text-indigo-600" />}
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
              icon={<FileText className="w-5 h-5" />}
              title="No SaaS invoices yet"
              description="Invoices generated for your clinic subscription will appear here."
            />
          ) : (
            <table className="min-w-full text-left text-sm tabular-nums">
              <thead className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-xs uppercase tracking-wide text-[var(--muted)]">
                <tr>
                  <th className="px-4 py-3 font-medium">Invoice</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Total</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Paid</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {rows.map((row) => (
                  <tr key={row.id} className="hover:bg-[var(--surface-muted)]/60">
                    <td className="px-4 py-3 font-medium font-mono text-[var(--text)]">{row.invoiceNumber}</td>
                    <td className="px-4 py-3 text-[var(--muted)]">{formatDate(row.invoiceDate)}</td>
                    <td className="px-4 py-3 text-[var(--text)]">
                      {formatPaise(row.totalAmountPaise || row.amountPaise, row.currency)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge tone={inferStatusTone(row.status)}>
                        {statusLabel(row.status)}
                      </StatusBadge>
                    </td>
                    <td className="px-4 py-3 text-[var(--muted)]">{formatDate(row.paidAt)}</td>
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
