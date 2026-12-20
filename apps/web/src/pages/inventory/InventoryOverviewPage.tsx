import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ClipboardList, Package, Plus, ShoppingCart, Boxes } from 'lucide-react';
import { inventoryApi } from '../../services/inventory';
import type { Product } from '../../types/inventory';
import { PageHeader, StatCard, StatGridSkeleton, StatusBadge } from '../../components/ui';

function money(value?: number | string | null) {
  return `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function InventoryOverviewPage() {
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [stock, setStock] = useState<{ items: number; units: number; value: number; lowStock: number } | null>(null);
  const [salesToday, setSalesToday] = useState({ quantity: 0, revenue: 0 });
  const [lowStock, setLowStock] = useState<Product[]>([]);

  useEffect(() => {
    Promise.all([
      inventoryApi.getStockReport(),
      inventoryApi.getSalesReport({ period: 'daily' }),
      inventoryApi.getLowStock(),
    ])
      .then(([stockRes, salesRes, low]) => {
        setStock(stockRes.summary);
        setSalesToday(salesRes.summary);
        setLowStock(low);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load inventory'))
      .finally(() => setIsLoading(false));
  }, []);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <StatGridSkeleton count={4} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Inventory"
        subtitle="Item master, stock levels, and sales."
        icon={<Boxes className="w-6 h-6 text-indigo-600" />}
      />
      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 flex gap-2 text-sm">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />{error}
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Link to="/inventory/items" className="block">
          <StatCard label="SKUs" value={stock?.items || 0} tone="primary" />
        </Link>
        <Link to="/inventory/stock" className="block">
          <StatCard label="Units on hand" value={stock?.units || 0} tone="info" />
        </Link>
        <Link to="/inventory/stock" className="block">
          <StatCard label="Stock value" value={money(stock?.value)} tone="success" />
        </Link>
        <Link to="/inventory/sales" className="block">
          <StatCard label="Sold today" value={`${salesToday.quantity} · ${money(salesToday.revenue)}`} tone="neutral" />
        </Link>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        <Link to="/inventory/items" className="btn-primary justify-center"><Plus className="w-4 h-4 mr-1" /> Item master</Link>
        <Link to="/inventory/stock" className="btn-secondary justify-center"><ClipboardList className="w-4 h-4 mr-1" /> Stock report</Link>
        <Link to="/inventory/sales" className="btn-secondary justify-center"><ShoppingCart className="w-4 h-4 mr-1" /> Sales report</Link>
        <Link to="/inventory/movements" className="btn-secondary justify-center"><Package className="w-4 h-4 mr-1" /> Stock entry</Link>
      </div>

      {lowStock.length > 0 && (
        <div className="card overflow-x-auto">
          <div className="px-3 py-2 border-b border-[var(--border)] text-sm font-semibold text-amber-800 bg-amber-50 flex items-center justify-between">
            <span>Low stock ({lowStock.length})</span>
            <Link to="/inventory/movements" className="text-xs font-medium text-blue-700 hover:underline">Restock &rarr;</Link>
          </div>
          <table className="w-full text-sm">
            <tbody className="divide-y divide-[var(--border)] tabular-nums">
              {lowStock.map((p) => (
                <tr key={p.id} className="hover:bg-[var(--surface-muted)]/60">
                  <td className="px-3 py-2 text-[var(--text)]">{p.name}</td>
                  <td className="px-3 py-2 font-mono text-xs text-[var(--muted)]">{p.sku}</td>
                  <td className="px-3 py-2 text-right">
                    <StatusBadge tone="warning">{p.currentStock ?? 0} on hand</StatusBadge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
