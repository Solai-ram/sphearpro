import { useState, useCallback, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  History,
  Plus,
  Users,
} from 'lucide-react';
import type { Patient } from '@his-lite/shared-types';
import { fetchApi } from '../../lib/api';
import { ageFromDob } from '../../lib/age';
import { formatDate } from '../../lib/format';
import {
  EmptyState,
  FilterBar,
  PageHeader,
  SearchInput,
  StatusBadge,
  TableSkeleton,
} from '../../components/ui';

interface PatientsListResponse {
  data: Patient[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

function initials(name?: string) {
  const parts = (name || 'P').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function PatientsListPage() {
  const [searchParams] = useSearchParams();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const limit = 20;
  const [searchInput, setSearchInput] = useState(searchParams.get('search') || '');
  const [activeSearch, setActiveSearch] = useState(searchParams.get('search') || '');
  const [genderFilter, setGenderFilter] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadPatients = useCallback(
    async (targetPage = page, targetSearch = activeSearch, targetGender = genderFilter) => {
      setIsLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (targetPage) params.append('page', String(targetPage));
        params.append('limit', String(limit));
        if (targetSearch.trim()) params.append('search', targetSearch.trim());
        if (targetGender) params.append('gender', targetGender);

        const response = await fetchApi<PatientsListResponse>(`/patients?${params.toString()}`);
        setPatients(response.data || []);
        setTotal(response.meta?.total || 0);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load patients');
      } finally {
        setIsLoading(false);
      }
    },
    [page, limit, activeSearch, genderFilter],
  );

  useEffect(() => {
    loadPatients(page, activeSearch, genderFilter);
  }, [page, activeSearch, genderFilter, loadPatients]);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveSearch(searchInput);
    setPage(1);
  };

  const resetFilters = () => {
    setSearchInput('');
    setActiveSearch('');
    setGenderFilter('');
    setPage(1);
  };

  const hasFilters = Boolean(searchInput || activeSearch || genderFilter);

  return (
    <div className="max-w-7xl mx-auto space-y-4 ui-fade-in">
      <PageHeader
        icon={<Users className="w-4 h-4" />}
        title="Patients"
        subtitle="Manage and search your registered patient directory."
        badge={
          total > 0 ? (
            <StatusBadge tone="neutral" className="tnum">
              {total.toLocaleString('en-IN')} total
            </StatusBadge>
          ) : undefined
        }
        actions={
          <Link to="/patients/new?intent=op" className="btn-primary text-sm">
            <Plus className="w-4 h-4 mr-1.5" />
            New OP Registration
          </Link>
        }
      />

      {error && (
        <div
          className="p-3 rounded-xl border text-sm flex items-center gap-2"
          style={{ background: 'var(--danger-soft)', borderColor: 'var(--danger)', color: 'var(--danger-text)' }}
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSearch}>
        <FilterBar
          onReset={hasFilters ? resetFilters : undefined}
          actions={
            <button type="submit" className="btn-primary text-xs sm:text-sm px-4">
              Apply
            </button>
          }
        >
          <SearchInput
            value={searchInput}
            onChange={setSearchInput}
            placeholder="Search name, phone, or patient #…"
            shortcutSlash
            className="flex-1 min-w-[220px]"
          />
          <select
            value={genderFilter}
            onChange={(e) => {
              setGenderFilter(e.target.value);
              setPage(1);
            }}
            className="input w-full sm:w-44"
            aria-label="Filter by gender"
          >
            <option value="">All genders</option>
            <option value="MALE">Male</option>
            <option value="FEMALE">Female</option>
            <option value="OTHER">Other</option>
            <option value="UNKNOWN">Unknown</option>
          </select>
        </FilterBar>
      </form>

      {isLoading ? (
        <TableSkeleton rows={8} cols={6} />
      ) : patients.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<Users className="w-5 h-5" />}
            title="No patients found"
            description={
              hasFilters
                ? 'Try clearing your search or gender filter.'
                : 'Register your first outpatient to get started.'
            }
            action={
              hasFilters ? (
                <button type="button" className="btn-secondary text-sm" onClick={resetFilters}>
                  Clear filters
                </button>
              ) : (
                <Link to="/patients/new?intent=op" className="btn-primary text-sm">
                  <Plus className="w-4 h-4 mr-1.5" />
                  New OP Registration
                </Link>
              )
            }
          />
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 z-10" style={{ background: 'var(--surface-muted)' }}>
                <tr className="border-b" style={{ borderColor: 'var(--border)' }}>
                  <th className="px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                    Patient
                  </th>
                  <th className="px-3.5 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                    Patient #
                  </th>
                  <th className="px-3.5 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                    Age / Gender
                  </th>
                  <th className="px-3.5 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                    Contact
                  </th>
                  <th className="px-3.5 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                    Registered
                  </th>
                  <th className="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
                {patients.map((patient) => {
                  const age = ageFromDob(patient.dateOfBirth);
                  return (
                    <tr key={patient.id} className="transition-colors hover:bg-[var(--surface-muted)]">
                      <td className="px-4 py-2.5">
                        <Link to={`/patients/${patient.id}`} className="flex items-center gap-2.5 group min-w-0">
                          <span
                            className="h-8 w-8 rounded-full inline-flex items-center justify-center text-[11px] font-bold shrink-0"
                            style={{ background: 'var(--primary-soft)', color: 'var(--primary-text)' }}
                          >
                            {initials(patient.name)}
                          </span>
                          <span
                            className="font-semibold text-[13px] truncate group-hover:underline"
                            style={{ color: 'var(--text)' }}
                          >
                            {patient.name}
                          </span>
                        </Link>
                      </td>
                      <td className="px-3.5 py-2.5">
                        <span
                          className="font-mono tnum text-xs px-2 py-0.5 rounded-md border"
                          style={{ background: 'var(--surface-muted)', borderColor: 'var(--border)', color: 'var(--text)' }}
                        >
                          {patient.patientNumber}
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5 whitespace-nowrap">
                        <span className="tnum text-[13px] font-medium mr-1.5" style={{ color: 'var(--text)' }}>
                          {age != null ? `${age} yrs` : '—'}
                        </span>
                        {patient.gender && (
                          <StatusBadge tone="neutral">{patient.gender}</StatusBadge>
                        )}
                      </td>
                      <td className="px-3.5 py-2.5 text-xs">
                        <p className="tnum font-medium" style={{ color: 'var(--text)' }}>{patient.phone || '—'}</p>
                        {patient.email && (
                          <p className="truncate max-w-[180px]" style={{ color: 'var(--muted)' }}>{patient.email}</p>
                        )}
                      </td>
                      <td className="px-3.5 py-2.5 tnum text-xs whitespace-nowrap" style={{ color: 'var(--muted)' }}>
                        {formatDate(patient.createdAt)}
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        <Link
                          to={`/patients/${patient.id}/history`}
                          className="inline-flex items-center gap-1 text-xs font-semibold hover:underline"
                          style={{ color: 'var(--primary)' }}
                        >
                          <History className="w-3.5 h-3.5" />
                          Full history
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {total > limit && (
            <div
              className="px-4 py-2.5 border-t flex items-center justify-between text-xs"
              style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
            >
              <span className="tnum">
                Showing {(page - 1) * limit + 1}–{Math.min(page * limit, total)} of {total}
              </span>
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="btn-secondary py-1 px-2 min-h-0 h-7"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="tnum px-2 font-medium" style={{ color: 'var(--text)' }}>
                  {page} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  className="btn-secondary py-1 px-2 min-h-0 h-7"
                  aria-label="Next page"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
