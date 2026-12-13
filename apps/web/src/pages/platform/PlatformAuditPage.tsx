import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Building2,
  Clock,
  List,
  Loader2,
  LogIn,
  Search,
  ShieldAlert,
  User,
} from 'lucide-react';
import { fetchApi } from '../../lib/api';

type AuditItem = {
  id: string;
  clinicId: string | null;
  clinicName: string;
  actorId: string | null;
  actorName: string;
  actorEmail: string | null;
  actorRole: string | null;
  action: string;
  entityType: string | null;
  entityId: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  result: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
};

type AuditResponse = {
  data: AuditItem[];
  clinics: Array<{ id: string; name: string }>;
  summary: {
    totalEvents: number;
    loginsToday: number;
    failedLoginsToday: number;
    activeClinicsToday: number;
  };
  meta: { page: number; limit: number; total: number; totalPages: number };
};

type Preset = 'ALL' | 'LOGINS' | 'FAILURES' | 'ADMIN';

function dayHeading(iso: string) {
  return new Date(iso).toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function timeOnly(iso: string) {
  return new Date(iso).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function PlatformAuditPage() {
  const [preset, setPreset] = useState<Preset>('ALL');
  const [clinicId, setClinicId] = useState('');
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [resultFilter, setResultFilter] = useState('');
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState<'TIMELINE' | 'TABLE'>('TIMELINE');

  const [data, setData] = useState<AuditResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        params.set('preset', preset);
        params.set('page', String(page));
        params.set('limit', '40');
        if (clinicId) params.set('clinicId', clinicId);
        if (search.trim()) params.set('search', search.trim());
        if (startDate) params.set('startDate', startDate);
        if (endDate) params.set('endDate', endDate);
        if (resultFilter) params.set('result', resultFilter);
        const res = await fetchApi<AuditResponse>(`/admin/audit-logs?${params.toString()}`);
        if (active) setData(res);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load platform audit logs');
      } finally {
        if (active) setLoading(false);
      }
    }, 200);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [preset, clinicId, search, startDate, endDate, resultFilter, page]);

  const groupedTimeline = useMemo(() => {
    const groups = new Map<string, AuditItem[]>();
    for (const item of data?.data || []) {
      const key = dayHeading(item.createdAt);
      const arr = groups.get(key) || [];
      arr.push(item);
      groups.set(key, arr);
    }
    return Array.from(groups.entries());
  }, [data]);

  const rows = data?.data || [];
  const summary = data?.summary;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-white">Platform Audit &amp; Access Timeline</h2>
          <p className="text-sm text-slate-400">
            Track who logged in, clinic activity, failed attempts, and administrative changes across all clinics.
          </p>
        </div>
        <div className="inline-flex rounded-lg border border-slate-800 bg-slate-900 p-1 text-xs">
          <button
            type="button"
            onClick={() => setViewMode('TIMELINE')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition ${
              viewMode === 'TIMELINE' ? 'bg-sky-500/20 text-sky-200' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            Timeline
          </button>
          <button
            type="button"
            onClick={() => setViewMode('TABLE')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition ${
              viewMode === 'TABLE' ? 'bg-sky-500/20 text-sky-200' : 'text-slate-400 hover:text-white'
            }`}
          >
            <List className="h-3.5 w-3.5" />
            Table
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
          <p className="text-xs text-slate-400 flex items-center gap-1.5">
            <Activity className="h-3.5 w-3.5 text-sky-400" /> Matching Events
          </p>
          <p className="mt-1 text-2xl font-bold text-white">{summary?.totalEvents ?? '—'}</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
          <p className="text-xs text-slate-400 flex items-center gap-1.5">
            <LogIn className="h-3.5 w-3.5 text-emerald-400" /> Logins Today
          </p>
          <p className="mt-1 text-2xl font-bold text-emerald-300">{summary?.loginsToday ?? '—'}</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
          <p className="text-xs text-slate-400 flex items-center gap-1.5">
            <ShieldAlert className="h-3.5 w-3.5 text-rose-400" /> Failed / Blocked Today
          </p>
          <p className="mt-1 text-2xl font-bold text-rose-300">{summary?.failedLoginsToday ?? '—'}</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
          <p className="text-xs text-slate-400 flex items-center gap-1.5">
            <Building2 className="h-3.5 w-3.5 text-amber-400" /> Active Clinics Today
          </p>
          <p className="mt-1 text-2xl font-bold text-amber-300">{summary?.activeClinicsToday ?? '—'}</p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {([
            { id: 'ALL', label: 'All Activity' },
            { id: 'LOGINS', label: 'Who Logged In (Auth)' },
            { id: 'FAILURES', label: 'Failures & Security' },
            { id: 'ADMIN', label: 'Admin & RBAC Changes' },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setPage(1);
                setPreset(tab.id);
              }}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                preset === tab.id
                  ? 'bg-sky-500 text-slate-950 font-semibold'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          <div className="relative lg:col-span-2">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
            <input
              className="w-full rounded-lg border border-slate-700 bg-slate-950 pl-9 pr-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
              placeholder="Search user, email, IP, action, clinic..."
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
            />
          </div>

          <select
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            value={clinicId}
            onChange={(e) => {
              setPage(1);
              setClinicId(e.target.value);
            }}
          >
            <option value="">All clinics</option>
            {(data?.clinics || []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            value={resultFilter}
            onChange={(e) => {
              setPage(1);
              setResultFilter(e.target.value);
            }}
          >
            <option value="">All results</option>
            <option value="SUCCESS">Success</option>
            <option value="FAILURE">Failure</option>
          </select>

          <input
            type="date"
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            value={startDate}
            onChange={(e) => {
              setPage(1);
              setStartDate(e.target.value);
            }}
            title="From date"
          />

          <input
            type="date"
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            value={endDate}
            onChange={(e) => {
              setPage(1);
              setEndDate(e.target.value);
            }}
            title="To date"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-sky-400" />
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-10 text-center text-sm text-slate-400">
          No audit events match the selected filters.
        </div>
      ) : viewMode === 'TIMELINE' ? (
        <div className="space-y-5">
          {groupedTimeline.map(([day, items]) => (
            <div key={day} className="space-y-2.5">
              <div className="sticky top-0 z-10 inline-flex items-center gap-2 rounded-full border border-slate-800 bg-slate-900 px-3 py-1 text-xs font-semibold text-slate-300">
                <Clock className="h-3.5 w-3.5 text-sky-400" />
                {day}
                <span className="text-slate-500">({items.length})</span>
              </div>
              <div className="relative ml-3 border-l border-slate-800 pl-5 space-y-2.5">
                {items.map((item) => {
                  const isFail = item.result !== 'SUCCESS' || item.action.includes('FAIL');
                  return (
                    <div
                      key={item.id}
                      className="relative rounded-xl border border-slate-800/90 bg-slate-900/70 p-3.5 hover:border-slate-700 transition"
                    >
                      <span
                        className={`absolute -left-[25px] top-4 h-2.5 w-2.5 rounded-full ring-4 ring-slate-950 ${
                          isFail ? 'bg-rose-500' : item.action.includes('LOGIN') ? 'bg-emerald-400' : 'bg-sky-400'
                        }`}
                      />
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`rounded-md px-2 py-0.5 text-[11px] font-semibold font-mono ${
                                isFail
                                  ? 'bg-rose-500/15 text-rose-300'
                                  : item.action.includes('LOGIN')
                                    ? 'bg-emerald-500/15 text-emerald-300'
                                    : 'bg-sky-500/15 text-sky-300'
                              }`}
                            >
                              {item.action}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-md bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                              <Building2 className="h-3 w-3 text-slate-400" />
                              {item.clinicName}
                            </span>
                            {item.entityType && (
                              <span className="text-[11px] text-slate-400">
                                {item.entityType}
                                {item.entityId ? ` · ${item.entityId.slice(0, 10)}` : ''}
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
                            <span className="inline-flex items-center gap-1 font-medium text-white">
                              <User className="h-3.5 w-3.5 text-slate-400" />
                              {item.actorName}
                            </span>
                            {item.actorEmail && <span className="text-slate-400">{item.actorEmail}</span>}
                            {item.actorRole && (
                              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] uppercase text-slate-300">
                                {item.actorRole}
                              </span>
                            )}
                            {item.ipAddress && <span className="font-mono text-[11px] text-slate-400">IP: {item.ipAddress}</span>}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-mono text-xs text-slate-300">{timeOnly(item.createdAt)}</p>
                          <p className={`text-[10px] font-semibold uppercase ${isFail ? 'text-rose-400' : 'text-emerald-400'}`}>
                            {item.result}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/70">
          <table className="min-w-full text-left text-xs">
            <thead className="border-b border-slate-800 text-[11px] uppercase tracking-wide text-slate-400">
              <tr>
                <th className="px-4 py-3">Time</th>
                <th className="px-4 py-3">Clinic</th>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Entity</th>
                <th className="px-4 py-3">IP Address</th>
                <th className="px-4 py-3">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-slate-800/40">
                  <td className="px-4 py-2.5 font-mono text-slate-300 whitespace-nowrap">
                    {new Date(r.createdAt).toLocaleString('en-IN')}
                  </td>
                  <td className="px-4 py-2.5 text-slate-200">{r.clinicName}</td>
                  <td className="px-4 py-2.5">
                    <p className="font-medium text-white">{r.actorName}</p>
                    {r.actorEmail && <p className="text-[11px] text-slate-400">{r.actorEmail}</p>}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-sky-300">{r.action}</td>
                  <td className="px-4 py-2.5 text-slate-300">{r.entityType || '—'}</td>
                  <td className="px-4 py-2.5 font-mono text-slate-400">{r.ipAddress || '—'}</td>
                  <td className="px-4 py-2.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        r.result === 'SUCCESS' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'
                      }`}
                    >
                      {r.result}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && data.meta.totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-slate-400 pt-2">
          <span>
            Page {data.meta.page} of {data.meta.totalPages} ({data.meta.total} events)
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-slate-200 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= data.meta.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-slate-200 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

