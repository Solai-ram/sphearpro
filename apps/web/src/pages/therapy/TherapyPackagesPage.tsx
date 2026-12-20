import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, AlertCircle, Plus, Edit2, Trash2, Package } from 'lucide-react';
import { therapyApi } from '../../services/therapy';
import type { TherapyPackage, TherapyType, SessionFrequency } from '../../types/therapy';
import {
  ConfirmDialog,
  EmptyState,
  Modal,
  PageHeader,
  StatusBadge,
  TableSkeleton,
  toast,
} from '../../components/ui';

const FREQUENCIES: SessionFrequency[] = [
  'WEEKLY', 'TWICE_WEEKLY', 'THREE_TIMES_WEEKLY', 'DAILY', 'EVERY_TWO_WEEKS', 'MONTHLY', 'CUSTOM',
];

export function TherapyPackagesPage() {
  const [packages, setPackages] = useState<TherapyPackage[]>([]);
  const [types, setTypes] = useState<TherapyType[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    therapyTypeId: '',
    name: '',
    totalSessions: '' as any,
    frequency: 'WEEKLY' as SessionFrequency,
    price: '' as any,
    validityDays: '' as any,
  });

  // Edit state
  const [editingPkg, setEditingPkg] = useState<TherapyPackage | null>(null);
  const [editForm, setEditForm] = useState({
    therapyTypeId: '',
    name: '',
    totalSessions: '' as any,
    frequency: 'WEEKLY' as SessionFrequency,
    price: '' as any,
    validityDays: '' as any,
    isActive: true,
  });
  const [isUpdating, setIsUpdating] = useState(false);

  // Add therapy type state
  const [typeModalTarget, setTypeModalTarget] = useState<'create' | 'edit' | null>(null);
  const [newType, setNewType] = useState({ name: '', description: '' });
  const [isCreatingType, setIsCreatingType] = useState(false);
  const [typeError, setTypeError] = useState<string | null>(null);

  // Delete state
  const [deletingPkg, setDeletingPkg] = useState<TherapyPackage | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const load = async () => {
    setIsLoading(true);
    try {
      const [pkg, typeList] = await Promise.all([therapyApi.getPackages(), therapyApi.getTypes()]);
      setPackages(pkg.data);
      setTypes(typeList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load therapy masters');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const onCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await therapyApi.createPackage({
        ...form,
        totalSessions: Number(form.totalSessions || 1),
        price: Number(form.price || 0),
        validityDays: form.validityDays ? Number(form.validityDays) : undefined,
      });
      setShowForm(false);
      toast.success(`Created package "${form.name}"`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create package');
    }
  };

  const startEdit = (pkg: TherapyPackage) => {
    setEditingPkg(pkg);
    setEditForm({
      therapyTypeId: pkg.therapyTypeId || (pkg.therapyType?.id || ''),
      name: pkg.name,
      totalSessions: pkg.totalSessions ? Number(pkg.totalSessions) : ('' as any),
      frequency: pkg.frequency,
      price: Number(pkg.price) > 0 ? Number(pkg.price) : ('' as any),
      validityDays: pkg.validityDays ? Number(pkg.validityDays) : ('' as any),
      isActive: pkg.isActive !== false,
    });
  };

  const onUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPkg) return;
    setIsUpdating(true);
    setError(null);
    try {
      await therapyApi.updatePackage(editingPkg.id, {
        name: editForm.name.trim(),
        therapyTypeId: editForm.therapyTypeId,
        totalSessions: Number(editForm.totalSessions),
        frequency: editForm.frequency,
        price: Number(editForm.price),
        validityDays: Number(editForm.validityDays),
        isActive: editForm.isActive,
      });
      setEditingPkg(null);
      toast.success(`Updated package "${editForm.name}"`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update package');
    } finally {
      setIsUpdating(false);
    }
  };

  const onDelete = async () => {
    if (!deletingPkg) return;
    setIsDeleting(true);
    setError(null);
    try {
      await therapyApi.deletePackage(deletingPkg.id);
      setDeletingPkg(null);
      toast.success(`Deleted package "${deletingPkg.name}"`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete package');
    } finally {
      setIsDeleting(false);
    }
  };

  const openTypeModal = (target: 'create' | 'edit') => {
    setNewType({ name: '', description: '' });
    setTypeError(null);
    setTypeModalTarget(target);
  };

  const onCreateType = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newType.name.trim();
    if (!name) return;
    setIsCreatingType(true);
    setTypeError(null);
    try {
      const created = await therapyApi.createType({
        name,
        description: newType.description.trim() || undefined,
      });
      const typeList = await therapyApi.getTypes();
      setTypes(typeList);
      if (typeModalTarget === 'edit') {
        setEditForm((f) => ({ ...f, therapyTypeId: created.id }));
      } else {
        setForm((f) => ({ ...f, therapyTypeId: created.id }));
      }
      setTypeModalTarget(null);
      setNewType({ name: '', description: '' });
      toast.success(`Added therapy type "${created.name}"`);
    } catch (err) {
      setTypeError(err instanceof Error ? err.message : 'Failed to add therapy type');
    } finally {
      setIsCreatingType(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Therapy masters"
        subtitle="Manage therapy packages, session counts, frequencies, and prices."
        icon={<Package className="w-6 h-6 text-indigo-600" />}
        backTo="/therapy"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/therapy/soap-templates" className="btn-secondary">
              SOAP Template Masters
            </Link>
            <button type="button" className="btn-primary" onClick={() => setShowForm(!showForm)}>
              <Plus className="w-4 h-4 mr-2" /> New Package
            </button>
          </div>
        }
      />

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 flex gap-2">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {showForm && (
        <form onSubmit={onCreate} className="card p-4 grid grid-cols-1 md:grid-cols-3 gap-3 bg-white border shadow-sm">
          <div>
            <label className="label text-xs">Therapy Type *</label>
            <select
              className="input"
              value={form.therapyTypeId}
              onChange={(e) => {
                if (e.target.value === '__new__') {
                  openTypeModal('create');
                  return;
                }
                setForm({ ...form, therapyTypeId: e.target.value });
              }}
              required
            >
              <option value="">-- Choose therapy type --</option>
              {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              <option value="__new__">+ Add new therapy type</option>
            </select>
          </div>
          <div>
            <label className="label text-xs">Package Name *</label>
            <input className="input" placeholder="e.g. Speech Therapy 12 Sessions" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </div>
          <div>
            <label className="label text-xs">Total Sessions *</label>
            <input className="input" type="number" min={1} placeholder="12" value={form.totalSessions || ''} onChange={(e) => setForm({ ...form, totalSessions: e.target.value === '' ? ('' as any) : Number(e.target.value) })} required />
          </div>
          <div>
            <label className="label text-xs">Frequency</label>
            <select className="input" value={form.frequency} onChange={(e) => setForm({ ...form, frequency: e.target.value as SessionFrequency })}>
              {FREQUENCIES.map((f) => <option key={f} value={f}>{f.replace(/_/g, ' ')}</option>)}
            </select>
          </div>
          <div>
            <label className="label text-xs">Price (₹) *</label>
            <input className="input" type="number" min={0} step="0.01" placeholder="0.00" value={form.price === 0 ? '' : (form.price || '')} onChange={(e) => setForm({ ...form, price: e.target.value === '' ? ('' as any) : Number(e.target.value) })} required />
          </div>
          <div>
            <label className="label text-xs">Validity (Days)</label>
            <input className="input" type="number" min={1} placeholder="90" value={form.validityDays || ''} onChange={(e) => setForm({ ...form, validityDays: e.target.value === '' ? ('' as any) : Number(e.target.value) })} />
          </div>
          <div className="md:col-span-3 flex justify-end gap-2 pt-2 border-t">
            <button className="btn-secondary" type="button" onClick={() => setShowForm(false)}>Cancel</button>
            <button className="btn-primary" type="submit">Save Package</button>
          </div>
        </form>
      )}

      {/* Add Therapy Type Modal */}
      <Modal
        open={Boolean(typeModalTarget)}
        onClose={() => setTypeModalTarget(null)}
        title="Add Therapy Type"
        size="md"
      >
        <form onSubmit={onCreateType} className="space-y-3">
          <div>
            <label className="label text-xs">Type Name *</label>
            <input
              className="input"
              autoFocus
              placeholder="e.g. Speech Therapy"
              value={newType.name}
              onChange={(e) => setNewType({ ...newType, name: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="label text-xs">Description</label>
            <textarea
              className="input"
              rows={2}
              placeholder="Optional notes about this therapy type"
              value={newType.description}
              onChange={(e) => setNewType({ ...newType, description: e.target.value })}
            />
          </div>
          {typeError && <p className="text-sm text-red-600">{typeError}</p>}
          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border)]">
            <button type="button" className="btn-secondary" onClick={() => setTypeModalTarget(null)} disabled={isCreatingType}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={isCreatingType || !newType.name.trim()}>
              {isCreatingType ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : null}
              Save Therapy Type
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Modal */}
      <Modal
        open={Boolean(editingPkg)}
        onClose={() => setEditingPkg(null)}
        title="Edit Therapy Master"
        size="lg"
      >
        {editingPkg && (
          <form onSubmit={onUpdate} className="space-y-3">
            <div>
              <label className="label text-xs">Therapy Type *</label>
              <select
                className="input"
                value={editForm.therapyTypeId}
                onChange={(e) => {
                  if (e.target.value === '__new__') {
                    openTypeModal('edit');
                    return;
                  }
                  setEditForm({ ...editForm, therapyTypeId: e.target.value });
                }}
                required
              >
                <option value="">-- Choose therapy type --</option>
                {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                <option value="__new__">+ Add new therapy type</option>
              </select>
            </div>
            <div>
              <label className="label text-xs">Package Name *</label>
              <input className="input" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label text-xs">Total Sessions *</label>
                <input className="input" type="number" min={1} placeholder="12" value={editForm.totalSessions || ''} onChange={(e) => setEditForm({ ...editForm, totalSessions: e.target.value === '' ? ('' as any) : Number(e.target.value) })} required />
              </div>
              <div>
                <label className="label text-xs">Frequency</label>
                <select className="input" value={editForm.frequency} onChange={(e) => setEditForm({ ...editForm, frequency: e.target.value as SessionFrequency })}>
                  {FREQUENCIES.map((f) => <option key={f} value={f}>{f.replace(/_/g, ' ')}</option>)}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label text-xs">Price (₹) *</label>
                <input className="input" type="number" min={0} step="0.01" placeholder="0.00" value={editForm.price === 0 ? '' : (editForm.price || '')} onChange={(e) => setEditForm({ ...editForm, price: e.target.value === '' ? ('' as any) : Number(e.target.value) })} required />
              </div>
              <div>
                <label className="label text-xs">Validity (Days)</label>
                <input className="input" type="number" min={1} placeholder="90" value={editForm.validityDays || ''} onChange={(e) => setEditForm({ ...editForm, validityDays: e.target.value === '' ? ('' as any) : Number(e.target.value) })} />
              </div>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <input
                type="checkbox"
                id="edit-is-active"
                className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 w-4 h-4"
                checked={editForm.isActive}
                onChange={(e) => setEditForm({ ...editForm, isActive: e.target.checked })}
              />
              <label htmlFor="edit-is-active" className="text-sm font-medium text-[var(--text)] cursor-pointer">
                Active (available for new therapy cases &amp; billing)
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border)]">
              <button type="button" className="btn-secondary" onClick={() => setEditingPkg(null)}>Cancel</button>
              <button type="submit" className="btn-primary" disabled={isUpdating}>
                {isUpdating ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : null}
                Update Package
              </button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingPkg)}
        onClose={() => setDeletingPkg(null)}
        onConfirm={onDelete}
        title="Delete Therapy Master"
        description={
          deletingPkg
            ? `Delete "${deletingPkg.name}"? If this package is already referenced in past cases or invoices, it will be safely deactivated.`
            : ''
        }
        confirmLabel="Confirm Delete"
        variant="danger"
        loading={isDeleting}
      />

      <div className="card overflow-x-auto">
        {isLoading ? (
          <div className="p-4">
            <TableSkeleton rows={6} cols={7} />
          </div>
        ) : packages.length === 0 ? (
          <EmptyState
            icon={<Package className="w-5 h-5" />}
            title="No therapy packages yet"
            description="Click New Package above to create your first therapy package."
            action={
              <button type="button" className="btn-primary" onClick={() => setShowForm(true)}>
                <Plus className="w-4 h-4 mr-1.5" /> New Package
              </button>
            }
          />
        ) : (
          <table className="w-full min-w-[700px]">
            <thead className="bg-[var(--surface-muted)] border-b border-[var(--border)]">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-[var(--muted)] uppercase">Name</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-[var(--muted)] uppercase">Type</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-[var(--muted)] uppercase">Sessions</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-[var(--muted)] uppercase">Frequency</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-[var(--muted)] uppercase">Price</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-[var(--muted)] uppercase">Status</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-[var(--muted)] uppercase">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {packages.map((p) => (
                <tr key={p.id} className="hover:bg-[var(--surface-muted)]/60">
                  <td className="px-4 py-3 font-medium text-[var(--text)]">{p.name}</td>
                  <td className="px-4 py-3 text-sm text-[var(--muted)]">{p.therapyType?.name || '—'}</td>
                  <td className="px-4 py-3 text-sm text-[var(--muted)]">{p.totalSessions}</td>
                  <td className="px-4 py-3 text-sm text-[var(--muted)]">{p.frequency.replace(/_/g, ' ')}</td>
                  <td className="px-4 py-3 text-sm font-semibold text-[var(--text)]">₹{Number(p.price).toFixed(2)}</td>
                  <td className="px-4 py-3 text-sm">
                    <StatusBadge tone={p.isActive !== false ? 'success' : 'neutral'}>
                      {p.isActive !== false ? 'Active' : 'Inactive'}
                    </StatusBadge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => startEdit(p)}
                        className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg text-xs font-medium flex items-center gap-1"
                        title="Edit package"
                      >
                        <Edit2 className="w-3.5 h-3.5" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingPkg(p)}
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg text-xs font-medium flex items-center gap-1"
                        title="Delete package"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </button>
                    </div>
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
