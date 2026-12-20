import { useEffect, useState } from 'react';
import { AlertCircle, Truck } from 'lucide-react';
import { inventoryApi } from '../../services/inventory';
import type { Supplier } from '../../types/inventory';
import { EmptyState, PageHeader, TableSkeleton, toast } from '../../components/ui';

export function InventorySuppliersPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [form, setForm] = useState({ name: '', phone: '', email: '' });

  const load = async () => {
    setIsLoading(true);
    try {
      setSuppliers(await inventoryApi.getSuppliers());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load suppliers');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Suppliers"
        subtitle="Vendors used for opening stock and purchases."
        icon={<Truck className="w-6 h-6 text-indigo-600" />}
        backTo="/inventory"
      />
      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 flex gap-2 text-sm">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />{error}
        </div>
      )}
      <form className="card p-4 grid grid-cols-1 md:grid-cols-4 gap-2" onSubmit={async (e) => {
        e.preventDefault();
        try {
          await inventoryApi.createSupplier(form);
          toast.success(`Added supplier "${form.name}".`);
          setForm({ name: '', phone: '', email: '' });
          await load();
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Failed to create supplier');
        }
      }}>
        <input className="input" placeholder="Supplier name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        <input className="input" placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        <input className="input" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <button className="btn-primary" type="submit">Add supplier</button>
      </form>
      <div className="card overflow-x-auto">
        {isLoading ? (
          <div className="p-4">
            <TableSkeleton rows={5} cols={3} />
          </div>
        ) : suppliers.length === 0 ? (
          <EmptyState
            icon={<Truck className="w-5 h-5" />}
            title="No suppliers yet"
            description="Add a vendor above to link purchases and opening stock."
          />
        ) : (
          <table className="w-full text-sm min-w-[480px]">
            <thead className="bg-[var(--surface-muted)] border-b border-[var(--border)]">
              <tr>
                <th className="px-3 py-2 text-left text-xs font-medium text-[var(--muted)] uppercase">Name</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-[var(--muted)] uppercase">Phone</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-[var(--muted)] uppercase">Email</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {suppliers.map((s) => (
                <tr key={s.id} className="hover:bg-[var(--surface-muted)]/60">
                  <td className="px-3 py-2 font-medium text-[var(--text)]">{s.name}</td>
                  <td className="px-3 py-2 text-[var(--muted)]">{s.phone || '—'}</td>
                  <td className="px-3 py-2 text-[var(--muted)]">{s.email || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
