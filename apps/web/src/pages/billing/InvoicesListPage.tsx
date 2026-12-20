import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, AlertCircle, ChevronLeft, ChevronRight, DollarSign, Receipt } from 'lucide-react';
import { billingApi } from '../../services/billing';
import type { Invoice, InvoiceFilters } from '../../types/billing';
import {
  EmptyState,
  FilterBar,
  PageHeader,
  SearchInput,
  StatusBadge,
  TableSkeleton,
  inferStatusTone,
} from '../../components/ui';

function rupees(value?: number | string) {
  return `₹${Number(value || 0).toFixed(2)}`;
}

export function InvoicesListPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [meta, setMeta] = useState({ page: 1, limit: 20, total: 0, totalPages: 0 });
  const [filters, setFilters] = useState<InvoiceFilters>({ page: 1, limit: 20, search: '', status: '' });
  const [outstanding, setOutstanding] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const [result, report] = await Promise.all([billingApi.getInvoices(filters), billingApi.outstanding()]);
        setInvoices(result.data);
        setMeta(result.meta);
        setOutstanding(report.totalOutstanding);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load invoices');
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, [filters]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Billing"
        subtitle={`Outstanding: ${rupees(outstanding)} · Page discounts: ${rupees(invoices.reduce((s, i) => s + Number(i.discountTotal || 0), 0))}`}
        icon={<Receipt className="w-6 h-6 text-indigo-600" />}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link to="/billing/payments" className="btn-secondary">Payments</Link>
            <Link to="/billing/new" className="btn-primary"><Plus className="w-4 h-4 mr-2" /> New billing</Link>
          </div>
        }
      />

      <FilterBar>
        <div className="flex-1 min-w-[220px]">
          <SearchInput
            value={filters.search || ''}
            onChange={(val) => setFilters({ ...filters, search: val, page: 1 })}
            placeholder="Search invoice # or patient..."
          />
        </div>
        <select
          className="input w-full sm:w-48"
          value={filters.status || ''}
          onChange={(e) => setFilters({ ...filters, status: e.target.value, page: 1 })}
        >
          <option value="">All statuses</option>
          <option value="PENDING">Pending</option>
          <option value="PARTIALLY_PAID">Partially paid</option>
          <option value="PAID">Paid</option>
          <option value="REFUNDED">Refunded</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
      </FilterBar>

      {error && <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 flex gap-2"><AlertCircle className="w-5 h-5" />{error}</div>}

      <div className="card overflow-x-auto">
        {isLoading ? (
          <div className="p-4">
            <TableSkeleton rows={6} cols={7} />
          </div>
        ) : invoices.length === 0 ? (
          <EmptyState
            icon={<DollarSign className="w-5 h-5" />}
            title="No invoices yet"
            description="Create a new invoice to record product, audio, or therapy billing."
            action={<Link to="/billing/new" className="btn-primary"><Plus className="w-4 h-4 mr-1.5" /> New billing</Link>}
          />
        ) : (
          <table className="w-full min-w-[700px]">
            <thead className="bg-[var(--surface-muted)] border-b border-[var(--border)]">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-[var(--muted)] uppercase">Invoice</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-[var(--muted)] uppercase">Patient</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-[var(--muted)] uppercase">Total</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-[var(--muted)] uppercase">Discount</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-[var(--muted)] uppercase">Outstanding</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-[var(--muted)] uppercase">Status</th>
                <th className="px-4 py-3 text-right"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)] tabular-nums">
              {invoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-[var(--surface-muted)]/60">
                  <td className="px-4 py-3 font-mono text-sm text-[var(--text)]">{inv.invoiceNumber}</td>
                  <td className="px-4 py-3 text-[var(--text)]">{inv.patient?.name}</td>
                  <td className="px-4 py-3 font-medium text-[var(--text)]">{rupees(inv.grandTotal)}</td>
                  <td className="px-4 py-3">
                    {Number(inv.discountTotal || 0) > 0 ? (
                      <StatusBadge tone="success">−{rupees(inv.discountTotal)}</StatusBadge>
                    ) : (
                      <span className="text-[var(--muted)] text-xs">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-[var(--text)]">{rupees(inv.outstanding)}</td>
                  <td className="px-4 py-3">
                    <StatusBadge tone={inferStatusTone(inv.status)}>{inv.status.replace('_', ' ')}</StatusBadge>
                  </td>
                  <td className="px-4 py-3 text-right"><Link to={`/billing/${inv.id}`} className="text-blue-600 hover:underline text-sm font-medium">View</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {meta.totalPages > 1 && (
          <div className="px-4 py-3 border-t border-[var(--border)] flex justify-between items-center">
            <span className="text-sm text-[var(--muted)]">Page {meta.page} of {meta.totalPages}</span>
            <div className="flex gap-2">
              <button type="button" className="btn-secondary" disabled={meta.page === 1} onClick={() => setFilters({ ...filters, page: (filters.page || 1) - 1 })}><ChevronLeft className="w-4 h-4" /></button>
              <button type="button" className="btn-secondary" disabled={meta.page === meta.totalPages} onClick={() => setFilters({ ...filters, page: (filters.page || 1) + 1 })}><ChevronRight className="w-4 h-4" /></button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
