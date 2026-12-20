import { useEffect, useState } from 'react';
import { AlertCircle, Package } from 'lucide-react';
import { inventoryApi } from '../../services/inventory';
import type { Product, StockTransaction, StockTxnType } from '../../types/inventory';
import {
  EmptyState,
  PageHeader,
  StatusBadge,
  TableSkeleton,
  toast,
} from '../../components/ui';

const STOCK_TYPES: Exclude<StockTxnType, 'SALE' | 'RETURN'>[] = ['PURCHASE', 'DAMAGE', 'ADJUSTMENT'];

export function InventoryStockEntryPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [transactions, setTransactions] = useState<StockTransaction[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [form, setForm] = useState<{
    productId: string;
    type: Exclude<StockTxnType, 'SALE' | 'RETURN'>;
    quantity: number;
    supplierName: string;
    unitCost?: number;
    note: string;
  }>({
    productId: '',
    type: 'PURCHASE',
    quantity: 1,
    supplierName: '',
    unitCost: undefined,
    note: '',
  });

  const load = async () => {
    setIsLoading(true);
    try {
      const [prod, tx] = await Promise.all([
        inventoryApi.getProducts({ limit: 100 }),
        inventoryApi.getStockTransactions(),
      ]);
      setProducts(prod.data || []);
      setTransactions(tx.data || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load stock movements');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleProductChange = (productId: string) => {
    const selectedProd = products.find((p) => p.id === productId);
    setForm((prev) => ({
      ...prev,
      productId,
      supplierName: selectedProd?.supplier || prev.supplierName,
    }));
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await inventoryApi.recordStock({
        productId: form.productId,
        type: form.type,
        quantity: form.quantity,
        supplierName: form.supplierName.trim() || undefined,
        unitCost: form.unitCost || undefined,
        note: form.note || undefined,
      });
      setForm((prev) => ({
        ...prev,
        quantity: 1,
        unitCost: undefined,
        note: '',
      }));
      toast.success('Stock movement recorded.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record stock');
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Stock entry"
        subtitle="Purchase, damage, or adjustment. Item returns use the Returns page."
        icon={<Package className="w-6 h-6 text-indigo-600" />}
        backTo="/inventory"
      />
      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 flex gap-2 text-sm">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />{error}
        </div>
      )}
      <form onSubmit={onSubmit} className="card p-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
        <select className="input" value={form.productId} onChange={(e) => handleProductChange(e.target.value)} required>
          <option value="">Select product *</option>
          {products.map((p) => <option key={p.id} value={p.id}>{p.sku} — {p.name}</option>)}
        </select>
        <select className="input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as Exclude<StockTxnType, 'SALE' | 'RETURN'> })}>
          {STOCK_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <input className="input" type="number" min={1} value={form.quantity} onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })} required />
        <input
          className="input"
          placeholder="Supplier name (optional)"
          value={form.supplierName}
          onChange={(e) => setForm({ ...form, supplierName: e.target.value })}
        />
        <input className="input" type="number" min={0} step="0.01" placeholder="Stock price (₹)" value={form.unitCost === 0 ? '' : (form.unitCost ?? '')} onChange={(e) => setForm({ ...form, unitCost: e.target.value === '' ? undefined : Number(e.target.value) })} />
        <input className="input" placeholder="Note" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
        <div className="col-span-2 md:col-span-3 flex justify-end">
          <button className="btn-primary" type="submit">Record movement</button>
        </div>
      </form>
      <div className="card overflow-x-auto">
        {isLoading ? (
          <div className="p-4">
            <TableSkeleton rows={6} cols={6} />
          </div>
        ) : transactions.length === 0 ? (
          <EmptyState
            icon={<Package className="w-5 h-5" />}
            title="No stock movements yet"
            description="Record a purchase, damage, or stock adjustment above."
          />
        ) : (
          <table className="w-full text-sm min-w-[640px]">
            <thead className="bg-[var(--surface-muted)] border-b border-[var(--border)]">
              <tr>
                <th className="px-3 py-2 text-left text-xs font-medium text-[var(--muted)] uppercase">When</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-[var(--muted)] uppercase">Product</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-[var(--muted)] uppercase">Supplier</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-[var(--muted)] uppercase">Type</th>
                <th className="px-3 py-2 text-right text-xs font-medium text-[var(--muted)] uppercase">Qty</th>
                <th className="px-3 py-2 text-right text-xs font-medium text-[var(--muted)] uppercase">Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)] tabular-nums">
              {transactions.map((t) => (
                <tr key={t.id} className="hover:bg-[var(--surface-muted)]/60">
                  <td className="px-3 py-2 whitespace-nowrap text-[var(--muted)]">{new Date(t.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</td>
                  <td className="px-3 py-2 font-medium text-[var(--text)]">{t.product?.name}</td>
                  <td className="px-3 py-2 text-[var(--muted)]">{t.supplierName || t.supplier?.name || '—'}</td>
                  <td className="px-3 py-2">
                    <StatusBadge tone={t.type === 'PURCHASE' ? 'success' : t.type === 'DAMAGE' ? 'danger' : 'info'}>
                      {t.type}
                    </StatusBadge>
                  </td>
                  <td className="px-3 py-2 text-right text-[var(--text)]">{t.quantity}</td>
                  <td className="px-3 py-2 text-right font-medium text-[var(--text)]">{t.balance}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
