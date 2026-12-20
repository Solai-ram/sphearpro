import { useEffect, useState } from 'react';
import { AlertCircle, Check, Loader2, RotateCcw, X } from 'lucide-react';
import { inventoryApi } from '../../services/inventory';
import { useAuth } from '../../auth/AuthContext';
import type { Product, StockReturnRequest } from '../../types/inventory';
import {
  EmptyState,
  Modal,
  PageHeader,
  StatusBadge,
  TableSkeleton,
  Tabs,
  inferStatusTone,
  toast,
} from '../../components/ui';

export function InventoryReturnRequestsPage() {
  const { hasRole } = useAuth();
  const isAdmin = hasRole('ADMIN');
  const [products, setProducts] = useState<Product[]>([]);
  const [requests, setRequests] = useState<StockReturnRequest[]>([]);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('ALL');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ productId: '', quantity: '' as any, reason: '' });
  const [rejectTargetId, setRejectTargetId] = useState<string | null>(null);
  const [rejectNote, setRejectNote] = useState('');

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [prod, ret] = await Promise.all([
        inventoryApi.getProducts({ limit: 200 }),
        inventoryApi.getReturnRequests(
          statusFilter === 'ALL' ? undefined : { status: statusFilter },
        ),
      ]);
      setProducts(prod.data || []);
      setRequests(ret.data || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load return requests');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [statusFilter]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await inventoryApi.createReturnRequest({
        productId: form.productId,
        quantity: form.quantity,
        reason: form.reason || undefined,
      });
      setForm({ productId: '', quantity: 1, reason: '' });
      toast.success('Return request submitted.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit return request');
    }
  };

  const review = async (id: string, approved: boolean, reviewNote?: string) => {
    setBusyId(id);
    setError(null);
    try {
      await inventoryApi.reviewReturnRequest(id, { approved, reviewNote });
      toast.success(approved ? 'Return request approved.' : 'Return request rejected.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Review failed');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Item returns"
        subtitle="Submit a return request — an admin must approve before stock is updated."
        icon={<RotateCcw className="w-6 h-6 text-indigo-600" />}
        backTo="/inventory"
      />

      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 flex gap-2 text-sm">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          {error}
        </div>
      )}

      <form onSubmit={onSubmit} className="card p-3 grid grid-cols-1 md:grid-cols-4 gap-2">
        <select
          className="input md:col-span-2"
          value={form.productId}
          onChange={(e) => setForm({ ...form, productId: e.target.value })}
          required
        >
          <option value="">Select product</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.sku} — {p.name} (stock: {p.currentStock ?? 0})
            </option>
          ))}
        </select>
        <input
          className="input"
          type="number"
          min={1}
          placeholder="Qty"
          value={form.quantity || ''}
          onChange={(e) => setForm({ ...form, quantity: e.target.value === '' ? ('' as any) : Number(e.target.value) })}
          required
        />
        <input
          className="input md:col-span-4"
          placeholder="Reason for return"
          value={form.reason}
          onChange={(e) => setForm({ ...form, reason: e.target.value })}
        />
        <div className="md:col-span-4 flex justify-end">
          <button type="submit" className="btn-primary">
            Submit return request
          </button>
        </div>
      </form>

      <Tabs
        variant="pill"
        items={[
          { id: 'ALL', label: 'All' },
          { id: 'PENDING', label: 'Pending' },
          { id: 'APPROVED', label: 'Approved' },
          { id: 'REJECTED', label: 'Rejected' },
        ]}
        value={statusFilter}
        onChange={(v) => setStatusFilter(v as typeof statusFilter)}
      />

      <Modal
        open={Boolean(rejectTargetId)}
        onClose={() => setRejectTargetId(null)}
        title="Reject return request"
        size="sm"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!rejectTargetId) return;
            const id = rejectTargetId;
            const note = rejectNote.trim() || undefined;
            setRejectTargetId(null);
            setRejectNote('');
            await review(id, false, note);
          }}
          className="space-y-3"
        >
          <div>
            <label className="label text-xs">Rejection reason (optional)</label>
            <textarea
              className="input"
              rows={3}
              placeholder="Reason for rejecting this return..."
              value={rejectNote}
              onChange={(e) => setRejectNote(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border)]">
            <button type="button" className="btn-secondary" onClick={() => setRejectTargetId(null)}>
              Cancel
            </button>
            <button type="submit" className="btn-danger">
              Reject request
            </button>
          </div>
        </form>
      </Modal>

      <div className="card overflow-x-auto">
        {loading ? (
          <div className="p-4">
            <TableSkeleton rows={5} cols={isAdmin ? 7 : 6} />
          </div>
        ) : requests.length === 0 ? (
          <EmptyState
            icon={<RotateCcw className="w-5 h-5" />}
            title="No return requests"
            description="Submitted product return requests will appear here for review."
          />
        ) : (
          <table className="w-full text-sm min-w-[680px]">
            <thead className="bg-[var(--surface-muted)] border-b border-[var(--border)]">
              <tr>
                <th className="px-3 py-2 text-left text-xs font-medium text-[var(--muted)] uppercase">Requested</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-[var(--muted)] uppercase">Product</th>
                <th className="px-3 py-2 text-right text-xs font-medium text-[var(--muted)] uppercase">Qty</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-[var(--muted)] uppercase">Reason</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-[var(--muted)] uppercase">By</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-[var(--muted)] uppercase">Status</th>
                {isAdmin && (
                  <th className="px-3 py-2 text-right text-xs font-medium text-[var(--muted)] uppercase">Actions</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)] tabular-nums">
              {requests.map((r) => (
                <tr key={r.id} className="hover:bg-[var(--surface-muted)]/60">
                  <td className="px-3 py-2 whitespace-nowrap text-[var(--muted)]">
                    {new Date(r.requestedAt).toLocaleString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </td>
                  <td className="px-3 py-2">
                    <p className="font-medium text-[var(--text)]">{r.product?.name}</p>
                    <p className="text-xs font-mono text-[var(--muted)]">{r.product?.sku}</p>
                  </td>
                  <td className="px-3 py-2 text-right text-[var(--text)]">{r.quantity}</td>
                  <td className="px-3 py-2 text-[var(--muted)]">{r.reason || '—'}</td>
                  <td className="px-3 py-2 text-[var(--text)]">{r.requester?.name || '—'}</td>
                  <td className="px-3 py-2">
                    <StatusBadge tone={inferStatusTone(r.status)}>{r.status}</StatusBadge>
                    {r.reviewNote && (
                      <p className="mt-1 text-xs text-[var(--muted)]">{r.reviewNote}</p>
                    )}
                  </td>
                  {isAdmin && (
                    <td className="px-3 py-2 text-right">
                      {r.status === 'PENDING' ? (
                        <div className="flex justify-end gap-1">
                          <button
                            type="button"
                            className="btn-secondary inline-flex items-center gap-1 px-2 py-1 text-xs text-emerald-700"
                            disabled={busyId === r.id}
                            onClick={() => void review(r.id, true)}
                          >
                            {busyId === r.id ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Check className="h-3 w-3" />
                            )}
                            Approve
                          </button>
                          <button
                            type="button"
                            className="btn-secondary inline-flex items-center gap-1 px-2 py-1 text-xs text-red-700"
                            disabled={busyId === r.id}
                            onClick={() => {
                              setRejectNote('');
                              setRejectTargetId(r.id);
                            }}
                          >
                            <X className="h-3 w-3" />
                            Reject
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-[var(--muted)]">
                          {r.reviewer?.name ? `by ${r.reviewer.name}` : '—'}
                        </span>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
