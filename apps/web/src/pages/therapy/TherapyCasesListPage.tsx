import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Plus, AlertCircle, ChevronLeft, ChevronRight, Activity, Calendar, Printer } from 'lucide-react';
import { therapyApi } from '../../services/therapy';
import type { TherapyCase, TherapyFilters } from '../../types/therapy';
import { useAuth } from '../../auth/AuthContext';
import {
  EmptyState,
  FilterBar,
  PageHeader,
  SearchInput,
  StatusBadge,
  TableSkeleton,
  inferStatusTone,
} from '../../components/ui';

function formatDaySlots(c: TherapyCase): string | null {
  const slots: string[] = c.daySlots || (
    Array.isArray(c.goals)
      ? (c.goals.every((g) => typeof g === 'string') ? (c.goals as string[]) : [])
      : (c.goals as any)?.daySlots || []
  );
  if (!slots || slots.length === 0) return null;
  const shortNames = slots.map((s) => s.replace(/^Every\s+/i, '').substring(0, 3));
  const time = c.timeSlot || (c.goals as any)?.timeSlot;
  return `Every ${shortNames.join(', ')}${time ? ` · ${time}` : ''}`;
}

export function TherapyCasesListPage() {
  const { user } = useAuth();
  const isDoctorOnly = user?.staffType === 'DOCTOR' && !(user.roles || []).includes('ADMIN');

  const [cases, setCases] = useState<TherapyCase[]>([]);
  const [meta, setMeta] = useState({ page: 1, limit: 20, total: 0, totalPages: 0 });
  const [filters, setFilters] = useState<TherapyFilters>({ page: 1, limit: 20, search: '', status: '' });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isDoctorOnly) return;
    const load = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const result = await therapyApi.getCases(filters);
        setCases(result.data);
        setMeta(result.meta);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load therapy cases');
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, [filters, isDoctorOnly]);

  if (isDoctorOnly) {
    return <Navigate to="/doctor/sessions" replace />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Therapy cases"
        subtitle="Registered therapy cases after an OP consultation"
        icon={<Activity className="w-6 h-6 text-indigo-600" />}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/reports/therapy" className="btn-secondary">
              <Printer className="w-4 h-4 mr-1.5" />
              Therapy report
            </Link>
            <Link to="/therapy/packages" className="btn-secondary">Therapy masters</Link>
            <Link to="/therapy/new" className="btn-primary">
              <Plus className="w-4 h-4 mr-2" />
              Therapy registration
            </Link>
          </div>
        }
      />

      <FilterBar>
        <div className="flex-1 min-w-[220px]">
          <SearchInput
            value={filters.search || ''}
            onChange={(val) => setFilters({ ...filters, search: val, page: 1 })}
            placeholder="Search by patient or case title..."
          />
        </div>
        <select
          className="input w-full sm:w-48"
          value={filters.status || ''}
          onChange={(e) => setFilters({ ...filters, status: e.target.value, page: 1 })}
        >
          <option value="">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="COMPLETED">Completed</option>
          <option value="DISCONTINUED">Discontinued</option>
        </select>
      </FilterBar>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-center gap-2">
          <AlertCircle className="w-5 h-5" />
          {error}
        </div>
      )}

      <div className="card overflow-x-auto">
        {isLoading ? (
          <div className="p-4">
            <TableSkeleton rows={6} cols={6} />
          </div>
        ) : cases.length === 0 ? (
          <EmptyState
            icon={<Activity className="w-5 h-5" />}
            title="No therapy cases yet"
            description="Register a new therapy case to start scheduling sessions and tracking SOAP notes."
            action={
              <Link to="/therapy/new" className="btn-primary">
                <Plus className="w-4 h-4 mr-1.5" /> Therapy registration
              </Link>
            }
          />
        ) : (
          <table className="w-full min-w-[680px]">
            <thead className="bg-[var(--surface-muted)] border-b border-[var(--border)]">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-[var(--muted)] uppercase">Patient</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-[var(--muted)] uppercase">Case</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-[var(--muted)] uppercase">Doctor</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-[var(--muted)] uppercase">Sessions</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-[var(--muted)] uppercase">Status</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-[var(--muted)] uppercase"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {cases.map((c) => (
                <tr key={c.id} className="hover:bg-[var(--surface-muted)]/60">
                  <td className="px-4 py-4">
                    <p className="font-medium text-[var(--text)]">{c.patient?.name}</p>
                    <p className="text-sm text-[var(--muted)] font-mono">{c.patient?.patientNumber}</p>
                  </td>
                  <td className="px-4 py-4">
                    <p className="font-medium text-[var(--text)]">{c.title}</p>
                    {c.assessment && (
                      <p className="text-xs text-[var(--muted)] truncate max-w-xs">{c.assessment}</p>
                    )}
                    {formatDaySlots(c) && (
                      <p className="text-xs text-blue-700 flex items-center gap-1 mt-1 font-medium bg-blue-50/90 px-2 py-0.5 rounded border border-blue-100 w-fit">
                        <Calendar className="w-3 h-3 text-blue-500 shrink-0" />
                        <span>{formatDaySlots(c)}</span>
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-4 text-sm text-[var(--text)]">{c.therapist?.name}</td>
                  <td className="px-4 py-4 text-sm text-[var(--text)]">{c._count?.sessions ?? 0}</td>
                  <td className="px-4 py-4">
                    <StatusBadge tone={inferStatusTone(c.status)}>{c.status}</StatusBadge>
                  </td>
                  <td className="px-4 py-4 text-right">
                    <Link to={`/therapy/${c.id}`} className="text-blue-600 hover:underline text-sm font-medium">View</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {meta.totalPages > 1 && (
          <div className="px-4 py-3 border-t border-[var(--border)] flex items-center justify-between">
            <span className="text-sm text-[var(--muted)]">Page {meta.page} of {meta.totalPages}</span>
            <div className="flex gap-2">
              <button type="button" className="btn-secondary" disabled={meta.page === 1} onClick={() => setFilters({ ...filters, page: (filters.page || 1) - 1 })}>
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button type="button" className="btn-secondary" disabled={meta.page === meta.totalPages} onClick={() => setFilters({ ...filters, page: (filters.page || 1) + 1 })}>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
