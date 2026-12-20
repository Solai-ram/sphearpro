import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  Eye,
  Loader2,
  Printer,
  RefreshCw,
  Repeat,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Stethoscope,
  UserPlus,
  Users,
} from 'lucide-react';
import { clinicalApi } from '../../services/clinical';
import { appointmentsApi } from '../../services/appointments';
import type { OpCase } from '../../types/clinical';
import { EmptyState, PageHeader, StatCard, StatusBadge, TableSkeleton } from '../../components/ui';

type DoctorOption = { id: string; name: string };

function toIsoDate(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatDateOnly(value?: string | Date) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

function formatVisitDate(value?: string | Date) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}-${mm}-${yyyy} ${hh}:${min}`;
}

function doctorDisplay(name?: string | null) {
  if (!name) return '—';
  return name.startsWith('Dr') ? name : `Dr. ${name}`;
}

function isReviewCase(c: any) {
  return c?.vitals?.isReview === true;
}

function receiptHref(c: any) {
  return `/patients/op-receipt/${c.id}${isReviewCase(c) ? '?type=review' : ''}`;
}

export function OpReceiptReprintPage() {
  const [filterCollapsed, setFilterCollapsed] = useState(false);

  const [regNo, setRegNo] = useState('');
  const [patientName, setPatientName] = useState('');
  const [phone, setPhone] = useState('');
  const [doctorId, setDoctorId] = useState('');
  const [visitType, setVisitType] = useState<'ALL' | 'NEW' | 'REVIEW'>('ALL');
  const [startDate, setStartDate] = useState(toIsoDate(new Date()));
  const [endDate, setEndDate] = useState(toIsoDate(new Date()));

  const [doctors, setDoctors] = useState<DoctorOption[]>([]);
  const [cases, setCases] = useState<OpCase[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [tableFilter, setTableFilter] = useState('');
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    appointmentsApi
      .getDoctors()
      .then((docs) => setDoctors([...docs].sort((a, b) => a.name.localeCompare(b.name))))
      .catch(() => setDoctors([]));
  }, []);

  const fetchCases = async () => {
    setIsLoading(true);
    setCurrentPage(1);

    try {
      const res = await clinicalApi.getAll({
        page: 1,
        limit: 500,
        regNo: regNo.trim() || undefined,
        patientName: patientName.trim() || undefined,
        phone: phone.trim() || undefined,
        providerId: doctorId || undefined,
        startDate: startDate ? `${startDate}T00:00:00.000Z` : undefined,
        endDate: endDate ? `${endDate}T23:59:59.999Z` : undefined,
      });

      let list = res.data || [];

      if (visitType !== 'ALL') {
        list = list.filter((c: any) => {
          const review = isReviewCase(c);
          return visitType === 'REVIEW' ? review : !review;
        });
      }

      setCases(list);
    } catch {
      setCases([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCases();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleReset = () => {
    setRegNo('');
    setPatientName('');
    setPhone('');
    setDoctorId('');
    setVisitType('ALL');
    setStartDate(toIsoDate(new Date()));
    setEndDate(toIsoDate(new Date()));
    setTableFilter('');
    setCurrentPage(1);
  };

  const filteredCases = useMemo(() => {
    if (!tableFilter.trim()) return cases;
    const q = tableFilter.toLowerCase().trim();
    return cases.filter((c: any) => {
      const p = c.patient || {};
      return (
        (p.name || '').toLowerCase().includes(q) ||
        (p.patientNumber || '').toLowerCase().includes(q) ||
        (p.phone || '').toLowerCase().includes(q) ||
        (c.provider?.name || '').toLowerCase().includes(q)
      );
    });
  }, [cases, tableFilter]);

  const stats = useMemo(() => {
    let review = 0;
    for (const c of cases as any[]) {
      if (isReviewCase(c)) review += 1;
    }
    return { total: cases.length, newVisits: cases.length - review, reviewVisits: review };
  }, [cases]);

  const totalPages = Math.ceil(filteredCases.length / pageSize) || 1;
  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredCases.slice(start, start + pageSize);
  }, [filteredCases, currentPage, pageSize]);

  const activeFilterCount = [
    regNo.trim(),
    patientName.trim(),
    phone.trim(),
    doctorId,
    visitType !== 'ALL' ? visitType : '',
  ].filter(Boolean).length;

  return (
    <div className="max-w-7xl mx-auto space-y-4 ui-fade-in">
      <PageHeader
        icon={<Printer className="h-4 w-4" />}
        title="OP Receipt Reprint"
        subtitle="Find a patient and reprint the OP registration receipt for new or review visits."
        actions={
          <>
            <button type="button" onClick={fetchCases} disabled={isLoading} className="btn-primary px-4 text-xs sm:text-sm">
              {isLoading ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5 mr-1.5" />}
              Search
            </button>
            <button type="button" onClick={handleReset} className="btn-secondary px-3 text-xs sm:text-sm">
              <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
              Reset
            </button>
          </>
        }
      />

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label="Visits found" value={stats.total} tone="primary" icon={<Users className="h-4 w-4" />} />
        <StatCard label="New registrations" value={stats.newVisits} tone="success" icon={<UserPlus className="h-4 w-4" />} />
        <StatCard label="Review visits" value={stats.reviewVisits} tone="info" icon={<Repeat className="h-4 w-4" />} />
      </div>

      {/* Filter panel */}
      <div className="card p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-blue-600" />
            <h2 className="text-sm font-semibold text-gray-900">Filters</h2>
            {activeFilterCount > 0 && (
              <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                {activeFilterCount} active
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setFilterCollapsed((p) => !p)}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-gray-500 hover:bg-gray-100 hover:text-gray-700"
          >
            <Eye className="h-3.5 w-3.5" />
            {filterCollapsed ? 'Show filters' : 'Hide filters'}
          </button>
        </div>

        {!filterCollapsed && (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="label text-xs text-gray-500">Reg No</label>
              <input
                type="text"
                placeholder="For example P000112"
                value={regNo}
                onChange={(e) => setRegNo(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && fetchCases()}
                className="input font-mono text-sm"
              />
            </div>

            <div>
              <label className="label text-xs text-gray-500">Patient name</label>
              <input
                type="text"
                placeholder="Search patient name"
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && fetchCases()}
                className="input text-sm"
              />
            </div>

            <div>
              <label className="label text-xs text-gray-500">Mobile</label>
              <input
                type="text"
                placeholder="Mobile number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && fetchCases()}
                className="input font-mono text-sm"
              />
            </div>

            <div>
              <label className="label text-xs text-gray-500">Doctor</label>
              <select
                value={doctorId}
                onChange={(e) => setDoctorId(e.target.value)}
                className="input text-sm"
              >
                <option value="">All doctors</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {doctorDisplay(d.name)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="label text-xs text-gray-500">Visit type</label>
              <select
                value={visitType}
                onChange={(e) => setVisitType(e.target.value as 'ALL' | 'NEW' | 'REVIEW')}
                className="input text-sm"
              >
                <option value="ALL">All visit types</option>
                <option value="NEW">New registration</option>
                <option value="REVIEW">Review visit</option>
              </select>
            </div>

            <div>
              <label className="label text-xs text-gray-500">From date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="input text-sm"
              />
            </div>

            <div>
              <label className="label text-xs text-gray-500">To date</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="input text-sm"
              />
            </div>

            <div className="flex items-end">
              <p className="w-full rounded-lg bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600">
                Showing <strong className="text-slate-900">{filteredCases.length}</strong> visits
                <br />
                <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                  <Calendar className="h-3 w-3" />
                  {formatDateOnly(startDate)} – {formatDateOnly(endDate)}
                </span>
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Results */}
      {isLoading ? (
        <TableSkeleton rows={6} cols={8} />
      ) : (
      <div className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4" style={{ borderColor: 'var(--border)' }}>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
            <input
              type="text"
              placeholder="Search reg no, name, mobile or doctor..."
              value={tableFilter}
              onChange={(e) => {
                setTableFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="input pl-9 text-sm"
            />
          </div>
          <label
            className="inline-flex items-center gap-1.5 self-start rounded-lg border px-2.5 py-1.5 text-xs sm:self-auto"
            style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--muted)' }}
          >
            Rows
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="bg-transparent font-semibold focus:outline-none"
              style={{ color: 'var(--text)' }}
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </label>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-[11px] font-semibold uppercase tracking-wide" style={{ background: 'var(--surface-muted)', color: 'var(--muted)' }}>
              <tr>
                <th className="whitespace-nowrap px-3 py-2.5">S. No</th>
                <th className="whitespace-nowrap px-3 py-2.5">Reg No</th>
                <th className="whitespace-nowrap px-3 py-2.5">Patient name</th>
                <th className="whitespace-nowrap px-3 py-2.5">Mobile</th>
                <th className="whitespace-nowrap px-3 py-2.5">Visit date</th>
                <th className="whitespace-nowrap px-3 py-2.5">Visit type</th>
                <th className="whitespace-nowrap px-3 py-2.5">Doctor</th>
                <th className="sticky right-0 whitespace-nowrap px-3 py-2.5 text-right" style={{ background: 'var(--surface-muted)' }}>Receipt</th>
              </tr>
            </thead>

            <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {paginatedData.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <EmptyState
                      icon={<Search className="h-5 w-5" />}
                      title="No OP visits found"
                      description={`Check your search or date range (${formatDateOnly(startDate)} to ${formatDateOnly(endDate)}).`}
                      action={
                        <button type="button" onClick={handleReset} className="btn-secondary px-3 py-1.5 text-xs">
                          <RotateCcw className="h-3.5 w-3.5 mr-1" />
                          Clear filters
                        </button>
                      }
                    />
                  </td>
                </tr>
              ) : (
                paginatedData.map((c: any, index) => {
                  const p = c.patient || {};
                  const review = isReviewCase(c);
                  return (
                    <tr key={c.id} className="hover:bg-[var(--surface-muted)] transition-colors">
                      <td className="whitespace-nowrap px-3 py-2.5 font-mono tnum text-xs" style={{ color: 'var(--muted)' }}>
                        {(currentPage - 1) * pageSize + index + 1}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5">
                        <Link
                          to={`/patients/${p.id}`}
                          className="font-mono tnum text-xs font-semibold hover:underline"
                          style={{ color: 'var(--primary)' }}
                        >
                          {p.patientNumber || '—'}
                        </Link>
                      </td>
                      <td
                        className="max-w-[14rem] truncate whitespace-nowrap px-3 py-2.5 text-sm font-medium"
                        style={{ color: 'var(--text)' }}
                        title={p.name || ''}
                      >
                        {p.name || '—'}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 font-mono tnum text-xs" style={{ color: 'var(--muted)' }}>
                        {p.phone || '—'}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 tnum text-xs" style={{ color: 'var(--muted)' }}>
                        {formatVisitDate(c.createdAt)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5">
                        <StatusBadge tone={review ? 'info' : 'success'}>
                          {review ? <Repeat className="h-2.5 w-2.5" /> : <UserPlus className="h-2.5 w-2.5" />}
                          {review ? 'Review' : 'New'}
                        </StatusBadge>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-xs font-medium" style={{ color: 'var(--text)' }}>
                        <span className="inline-flex items-center gap-1">
                          <Stethoscope className="h-3 w-3 opacity-60" />
                          {doctorDisplay(c.provider?.name)}
                        </span>
                      </td>
                      <td className="sticky right-0 whitespace-nowrap px-3 py-2.5 text-right" style={{ background: 'var(--surface)' }}>
                        <Link
                          to={receiptHref(c)}
                          className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors"
                          style={{
                            background: 'var(--primary-soft)',
                            borderColor: 'var(--primary)',
                            color: 'var(--primary-text)',
                          }}
                        >
                          <Printer className="h-3.5 w-3.5" />
                          Reprint
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {filteredCases.length > 0 && (
          <div
            className="flex flex-col items-center justify-between gap-2 border-t px-4 py-3 text-xs sm:flex-row"
            style={{ borderColor: 'var(--border)', background: 'var(--surface-muted)', color: 'var(--muted)' }}
          >
            <span className="tnum">
              Showing <strong style={{ color: 'var(--text)' }}>{Math.min((currentPage - 1) * pageSize + 1, filteredCases.length)}</strong> to{' '}
              <strong style={{ color: 'var(--text)' }}>{Math.min(currentPage * pageSize, filteredCases.length)}</strong> of{' '}
              <strong style={{ color: 'var(--text)' }}>{filteredCases.length}</strong> visits
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="btn-secondary px-3 py-1 text-xs min-h-0 h-7 disabled:opacity-40"
              >
                Previous
              </button>
              <span className="tnum px-1 font-medium" style={{ color: 'var(--text)' }}>
                Page {currentPage} of {totalPages}
              </span>
              <button
                type="button"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="btn-secondary px-3 py-1 text-xs min-h-0 h-7 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
      )}
    </div>
  );
}
