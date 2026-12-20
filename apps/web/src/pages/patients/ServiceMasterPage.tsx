import { useEffect, useState } from 'react';
import { AlertCircle, ListChecks, Loader2, Edit2, Trash2 } from 'lucide-react';
import { servicesApi, type ServiceMaster, type ServiceMasterCategory } from '../../services/services';
import {
  ConfirmDialog,
  EmptyState,
  Modal,
  PageHeader,
  StatusBadge,
  TableSkeleton,
  toast,
} from '../../components/ui';

function rupees(value?: number) {
  return `₹${Number(value || 0).toFixed(2)}`;
}

const emptyForm = {
  name: '',
  category: 'CONSULTATION' as ServiceMasterCategory,
  price: '' as unknown as number,
  discount: '' as unknown as number,
  description: '',
};

export function ServiceMasterPage() {
  const [services, setServices] = useState<ServiceMaster[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [isLoading, setIsLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  // Edit state
  const [editingService, setEditingService] = useState<ServiceMaster | null>(null);
  const [editForm, setEditForm] = useState({
    name: '',
    category: 'CONSULTATION' as ServiceMasterCategory,
    price: '' as unknown as number,
    discount: '' as unknown as number,
    description: '',
    isActive: true,
  });
  const [isUpdating, setIsUpdating] = useState(false);

  // Delete & toggle active state
  const [deletingService, setDeletingService] = useState<ServiceMaster | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [toggleTarget, setToggleTarget] = useState<ServiceMaster | null>(null);
  const [isToggling, setIsToggling] = useState(false);

  const load = async () => {
    setIsLoading(true);
    try {
      const list = await servicesApi.list({ limit: 200 });
      setServices(list.data || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load services');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSaved(null);
    try {
      const created = await servicesApi.create({
        name: form.name.trim(),
        category: form.category,
        price: Number(form.price),
        discount: Number(form.discount || 0),
        description: form.description.trim() || undefined,
      });
      toast.success('Service created', `${created.name} (${rupees(created.price)})`);
      setForm(emptyForm);
      await load();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to create service';
      setError(msg);
      toast.error('Create failed', msg);
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (row: ServiceMaster) => {
    setEditingService(row);
    setEditForm({
      name: row.name,
      category: row.category || 'CONSULTATION',
      price: Number(row.price) > 0 ? Number(row.price) : ('' as any),
      discount: Number(row.discount) > 0 ? Number(row.discount) : ('' as any),
      description: row.description || '',
      isActive: row.isActive !== false,
    });
  };

  const onUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingService) return;
    setIsUpdating(true);
    setError(null);
    try {
      await servicesApi.update(editingService.id, {
        name: editForm.name.trim(),
        category: editForm.category,
        price: Number(editForm.price),
        discount: Number(editForm.discount || 0),
        description: editForm.description.trim() || undefined,
        isActive: editForm.isActive,
      });
      setEditingService(null);
      toast.success('Service updated', editForm.name);
      await load();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to update service';
      setError(msg);
      toast.error('Update failed', msg);
    } finally {
      setIsUpdating(false);
    }
  };

  const onDelete = async () => {
    if (!deletingService) return;
    setIsDeleting(true);
    setError(null);
    try {
      const targetName = deletingService.name;
      await servicesApi.delete(deletingService.id);
      setDeletingService(null);
      toast.success('Service removed', targetName);
      await load();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to delete service';
      setError(msg);
      toast.error('Delete failed', msg);
    } finally {
      setIsDeleting(false);
    }
  };

  const confirmToggleActive = async () => {
    if (!toggleTarget) return;
    setIsToggling(true);
    setError(null);
    try {
      await servicesApi.update(toggleTarget.id, { isActive: !toggleTarget.isActive });
      toast.success(
        toggleTarget.isActive ? 'Service deactivated' : 'Service activated',
        toggleTarget.name,
      );
      setToggleTarget(null);
      await load();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to update service';
      setError(msg);
      toast.error('Update failed', msg);
    } finally {
      setIsToggling(false);
    }
  };

  return (
    <div className="w-full max-w-6xl mx-auto space-y-4 ui-fade-in">
      <PageHeader
        icon={<ListChecks className="w-4 h-4" />}
        title="Service masters"
        subtitle="Create and manage priced services used in OP registration, review, and billing."
        badge={
          <StatusBadge tone="neutral" className="tnum">
            {services.length} services
          </StatusBadge>
        }
      />

      {error && (
        <div
          className="p-3 rounded-xl border flex gap-2 text-sm"
          style={{ background: 'var(--danger-soft)', borderColor: 'var(--danger)', color: 'var(--danger-text)' }}
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          {error}
        </div>
      )}
      {saved && (
        <div
          className="p-3 rounded-xl text-sm"
          style={{ background: 'var(--success-soft)', color: 'var(--success-text)' }}
        >
          {saved}
        </div>
      )}

      <form onSubmit={onSubmit} className="card p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
        <div>
          <label className="label text-xs">Service name *</label>
          <input
            className="input"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="e.g. New OP consultation"
            required
          />
        </div>
        <div>
          <label className="label text-xs">Category</label>
          <select
            className="input"
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value as ServiceMasterCategory })}
          >
            <option value="CONSULTATION">Consultation</option>
            <option value="REVIEW">Review</option>
            <option value="OTHER">Other Procedure / Service</option>
          </select>
        </div>
        <div>
          <label className="label text-xs">Price (₹) *</label>
          <input
            className="input"
            type="number"
            min={0}
            step="0.01"
            placeholder="0.00"
            value={form.price === 0 ? '' : (form.price ?? '')}
            onChange={(e) => setForm({ ...form, price: e.target.value === '' ? ('' as any) : Number(e.target.value) })}
            required
          />
        </div>
        <div>
          <label className="label text-xs text-emerald-700 font-semibold">Discount amount (₹)</label>
          <input
            className="input border-emerald-300 bg-emerald-50/20 text-emerald-900"
            type="number"
            min={0}
            step="0.01"
            value={form.discount === 0 ? '' : (form.discount ?? '')}
            onChange={(e) => setForm({ ...form, discount: e.target.value === '' ? ('' as any) : Number(e.target.value) })}
            placeholder="0.00"
          />
        </div>
        <div className="md:col-span-4">
          <label className="label text-xs">Description (optional)</label>
          <input
            className="input"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Optional service notes"
          />
        </div>
        <div className="md:col-span-4 flex flex-wrap items-center justify-between gap-2 pt-1 border-t">
          <p className="text-xs text-gray-500">
            Default services are preloaded. Edit prices inline or add a new service below.
          </p>
          <button type="submit" className="btn-primary" disabled={saving || isLoading}>
            {saving ? (
              <span className="inline-flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" /> Saving…
              </span>
            ) : (
              'Save & Add'
            )}
          </button>
        </div>
      </form>

      {/* Edit Modal */}
      <Modal
        open={Boolean(editingService)}
        onClose={() => setEditingService(null)}
        title="Edit Service Master"
        description="Update pricing, category, or active status."
        size="lg"
      >
        <form id="edit-service-form" onSubmit={onUpdate} className="space-y-3">
          <div>
            <label className="label text-xs">Service Name *</label>
            <input
              className="input"
              value={editForm.name}
              onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
              required
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="label text-xs">Category</label>
              <select
                className="input"
                value={editForm.category}
                onChange={(e) => setEditForm({ ...editForm, category: e.target.value as ServiceMasterCategory })}
              >
                <option value="CONSULTATION">Consultation</option>
                <option value="REVIEW">Review</option>
                <option value="OTHER">Other Procedure / Service</option>
              </select>
            </div>
            <div>
              <label className="label text-xs">Price (₹) *</label>
              <input
                className="input tnum"
                type="number"
                min={0}
                step="0.01"
                placeholder="0.00"
                value={editForm.price === 0 ? '' : (editForm.price ?? '')}
                onChange={(e) => setEditForm({ ...editForm, price: e.target.value === '' ? ('' as any) : Number(e.target.value) })}
                required
              />
            </div>
            <div>
              <label className="label text-xs">Discount (₹)</label>
              <input
                className="input tnum"
                type="number"
                min={0}
                step="0.01"
                value={editForm.discount === 0 ? '' : (editForm.discount ?? '')}
                onChange={(e) => setEditForm({ ...editForm, discount: e.target.value === '' ? ('' as any) : Number(e.target.value) })}
                placeholder="0.00"
              />
            </div>
          </div>
          <div>
            <label className="label text-xs">Description (optional)</label>
            <input
              className="input"
              value={editForm.description}
              onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
            />
          </div>
          <label className="flex items-center gap-2 pt-1 cursor-pointer text-sm" style={{ color: 'var(--text)' }}>
            <input
              type="checkbox"
              id="edit-serv-active"
              className="rounded w-4 h-4"
              checked={editForm.isActive}
              onChange={(e) => setEditForm({ ...editForm, isActive: e.target.checked })}
            />
            Active (available for OP registration &amp; billing)
          </label>
          <div className="flex justify-end gap-2 pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
            <button type="button" className="btn-secondary text-sm" onClick={() => setEditingService(null)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary text-sm" disabled={isUpdating}>
              {isUpdating && <Loader2 className="w-4 h-4 animate-spin mr-1.5" />}
              Update Service
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingService)}
        onClose={() => setDeletingService(null)}
        onConfirm={() => void onDelete()}
        variant="danger"
        loading={isDeleting}
        title="Delete Service Master?"
        description={`"${deletingService?.name || ''}" will be removed. If referenced in past OP bills, it will be safely deactivated.`}
        confirmLabel="Confirm Delete"
      />

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        onClose={() => setToggleTarget(null)}
        onConfirm={() => void confirmToggleActive()}
        loading={isToggling}
        title={`${toggleTarget?.isActive ? 'Deactivate' : 'Activate'} service?`}
        description={`${toggleTarget?.isActive ? 'Hide' : 'Enable'} "${toggleTarget?.name || ''}" in OP registration and billing dropdowns.`}
        confirmLabel={toggleTarget?.isActive ? 'Deactivate' : 'Activate'}
      />

      <div className="card overflow-hidden">
        <div
          className="px-4 py-3 border-b text-sm font-semibold"
          style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
        >
          Service Catalogue
        </div>
        {isLoading ? (
          <TableSkeleton rows={6} cols={6} />
        ) : !services.length ? (
          <EmptyState
            icon={<ListChecks className="w-5 h-5" />}
            title="No services yet"
            description="Add a service using the form above."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead style={{ background: 'var(--surface-muted)' }}>
                <tr className="text-left text-[11px] uppercase tracking-wider border-b" style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}>
                  <th className="px-4 py-2.5">Code / Name</th>
                  <th className="px-4 py-2.5">Category</th>
                  <th className="px-4 py-2.5">Price</th>
                  <th className="px-4 py-2.5">Discount</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
                {services.map((row) => (
                  <tr key={row.id} className="hover:bg-[var(--surface-muted)] transition-colors">
                    <td className="px-4 py-2.5">
                      <p className="font-semibold text-[13px]" style={{ color: 'var(--text)' }}>{row.name}</p>
                      {row.code && <p className="font-mono text-[11px]" style={{ color: 'var(--muted)' }}>{row.code}</p>}
                    </td>
                    <td className="px-4 py-2.5 text-xs" style={{ color: 'var(--muted)' }}>
                      {row.category || 'CONSULTATION'}
                    </td>
                    <td className="px-4 py-2.5 tnum font-semibold" style={{ color: 'var(--text)' }}>
                      {rupees(row.price)}
                    </td>
                    <td className="px-4 py-2.5 tnum font-medium" style={{ color: 'var(--success-text)' }}>
                      {row.discount ? rupees(row.discount) : '—'}
                    </td>
                    <td className="px-4 py-2.5">
                      <StatusBadge dot tone={row.isActive ? 'success' : 'neutral'}>
                        {row.isActive ? 'Active' : 'Inactive'}
                      </StatusBadge>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          className="p-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1 hover:bg-[var(--primary-soft)]"
                          style={{ color: 'var(--primary)' }}
                          onClick={() => startEdit(row)}
                          title="Edit service"
                        >
                          <Edit2 className="w-3.5 h-3.5" /> Edit
                        </button>
                        <button
                          type="button"
                          className="p-1.5 rounded-lg text-xs font-medium hover:bg-[var(--surface-muted)]"
                          style={{ color: 'var(--muted)' }}
                          onClick={() => setToggleTarget(row)}
                          title={row.isActive ? 'Deactivate service' : 'Activate service'}
                        >
                          {row.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                        <button
                          type="button"
                          className="p-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1 hover:bg-[var(--danger-soft)]"
                          style={{ color: 'var(--danger)' }}
                          onClick={() => setDeletingService(row)}
                          title="Delete service"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
