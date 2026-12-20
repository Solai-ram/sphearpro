import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CreditCard, DollarSign, RefreshCw, Wallet } from 'lucide-react';
import { billingApi } from '../../services/billing';
import { formatDateTime } from '../../lib/format';
import type { Payment } from '../../types/billing';
import {
  EmptyState,
  PageHeader,
  StatCard,
  StatusBadge,
  TableSkeleton,
} from '../../components/ui';

export function PaymentsPage() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revenue, setRevenue] = useState<{ collected: number; refunded: number; net: number } | null>(null);

  useEffect(() => {
    const load = async () => {
      setIsLoading(true);
      try {
        const [list, report] = await Promise.all([billingApi.getPayments({ page: 1 }), billingApi.revenue()]);
        setPayments(list.data);
        setRevenue(report);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load payments');
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payments"
        subtitle="Receipt ledger and collection totals"
        icon={<Wallet className="w-6 h-6 text-indigo-600" />}
        backTo="/billing"
      />
      {revenue && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard label="Collected" value={`₹${revenue.collected.toFixed(2)}`} icon={<DollarSign className="w-4 h-4" />} tone="success" />
          <StatCard label="Refunded" value={`₹${revenue.refunded.toFixed(2)}`} icon={<RefreshCw className="w-4 h-4" />} tone="warning" />
          <StatCard label="Net" value={`₹${revenue.net.toFixed(2)}`} icon={<CreditCard className="w-4 h-4" />} tone="primary" />
        </div>
      )}
      {error && <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 flex gap-2"><AlertCircle className="w-5 h-5" />{error}</div>}
      <div className="card overflow-x-auto">
        {isLoading ? (
          <div className="p-4">
            <TableSkeleton rows={6} cols={6} />
          </div>
        ) : payments.length === 0 ? (
          <EmptyState
            icon={<Wallet className="w-5 h-5" />}
            title="No payments recorded yet"
            description="Payments recorded against invoices will appear here."
          />
        ) : (
          <table className="w-full min-w-[640px]">
            <thead className="bg-[var(--surface-muted)] border-b border-[var(--border)]">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-[var(--muted)] uppercase">Date</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-[var(--muted)] uppercase">Patient</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-[var(--muted)] uppercase">Invoice</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-[var(--muted)] uppercase">Method</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-[var(--muted)] uppercase">Amount</th>
                <th className="px-4 py-3 text-right"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)] tabular-nums">
              {payments.map((p) => (
                <tr key={p.id} className="hover:bg-[var(--surface-muted)]/60">
                  <td className="px-4 py-3 text-sm text-[var(--muted)]">{formatDateTime(p.paidAt)}</td>
                  <td className="px-4 py-3 text-[var(--text)]">{p.patient?.name}</td>
                  <td className="px-4 py-3 font-mono text-sm">
                    {p.invoice ? <Link className="text-blue-600 hover:underline" to={`/billing/${p.invoice.id}`}>{p.invoice.invoiceNumber}</Link> : '—'}
                  </td>
                  <td className="px-4 py-3 text-sm">
                    <StatusBadge tone="neutral">{p.method}</StatusBadge>
                  </td>
                  <td className="px-4 py-3 font-medium text-[var(--text)]">₹{Number(p.amount).toFixed(2)}</td>
                  <td className="px-4 py-3 text-right">
                    <button type="button" className="text-blue-600 hover:underline text-sm font-medium" onClick={() => billingApi.downloadReceiptPdf(p.id).catch((err) => setError(err.message))}>
                      Receipt PDF
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
