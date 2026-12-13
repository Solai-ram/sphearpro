import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Calendar, Loader2, Search, Stethoscope, User, X } from 'lucide-react';
import { therapyApi } from '../../services/therapy';
import type { TherapySession } from '../../types/therapy';
import { useAuth } from '../../auth/AuthContext';

type DateQuickFilter = 'ALL' | 'TODAY' | 'TOMORROW' | 'WEEK' | 'OVERDUE';
type SortOption = 'ASC' | 'DESC' | 'NAME';

const STATUS_BADGE: Record<string, string> = {
  SCHEDULED: 'badge-info',
  COMPLETED: 'badge-success',
  CANCELLED: 'badge-danger',
  RESCHEDULED: 'badge-warning',
  NO_SHOW: 'badge-gray',
};

function ymdLocal(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatWhen(iso: string) {
  const d = new Date(iso);
  return {
    date: d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }),
    time: d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
  };
}

export function DoctorSessionsPage() {
  const { user, hasRole } = useAuth();
  const navigate = useNavigate();
  const [sessions, setSessions] = useState<TherapySession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [dateQuick, setDateQuick] = useState<DateQuickFilter>('ALL');
  const [exactDate, setExactDate] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [caseFilter, setCaseFilter] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('ASC');

  useEffect(() => {
    if (!hasRole('DOCTOR', 'ADMIN')) return;
    let cancelled = false;
    setLoading(true);
    therapyApi
      .listMyDoctorSessions()
      .then((data) => {
        if (!cancelled) setSessions(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load sessions');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id, user?.staffProfileId]);

  const caseOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of sessions) {
      if (s.therapyCaseId && s.therapyCase?.title) {
        map.set(s.therapyCaseId, s.therapyCase.title);
      }
    }
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [sessions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const now = new Date();
    const todayKey = ymdLocal(now);
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowKey = ymdLocal(tomorrow);
    const weekEnd = new Date(now);
    weekEnd.setDate(weekEnd.getDate() + 7);
    const weekEndKey = ymdLocal(weekEnd);

    const list = sessions.filter((s) => {
      if (q) {
        const name = s.therapyCase?.patient?.name?.toLowerCase() || '';
        const number = s.therapyCase?.patient?.patientNumber?.toLowerCase() || '';
        const phone = (s.therapyCase?.patient as any)?.phone?.toLowerCase?.() || '';
        const title = s.therapyCase?.title?.toLowerCase() || '';
        if (!name.includes(q) && !number.includes(q) && !phone.includes(q) && !title.includes(q)) {
          return false;
        }
      }
      if (statusFilter && s.status !== statusFilter) return false;
      if (caseFilter && s.therapyCaseId !== caseFilter) return false;

      const sDateKey = ymdLocal(new Date(s.scheduledAt));
      if (exactDate) {
        if (sDateKey !== exactDate) return false;
      } else if (dateQuick === 'TODAY') {
        if (sDateKey !== todayKey) return false;
      } else if (dateQuick === 'TOMORROW') {
        if (sDateKey !== tomorrowKey) return false;
      } else if (dateQuick === 'WEEK') {
        if (sDateKey < todayKey || sDateKey > weekEndKey) return false;
      } else if (dateQuick === 'OVERDUE') {
        if (sDateKey >= todayKey || s.status === 'COMPLETED' || s.status === 'CANCELLED') return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'NAME') {
        return (a.therapyCase?.patient?.name || '').localeCompare(b.therapyCase?.patient?.name || '');
      }
      const diff = new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime();
      return sortBy === 'DESC' ? -diff : diff;
    });
  }, [sessions, search, dateQuick, exactDate, statusFilter, caseFilter, sortBy]);

  const hasActiveFilters = Boolean(search || exactDate || dateQuick !== 'ALL' || statusFilter || caseFilter || sortBy !== 'ASC');

  const clearFilters = () => {
    setSearch('');
    setDateQuick('ALL');
    setExactDate('');
    setStatusFilter('');
    setCaseFilter('');
    setSortBy('ASC');
  };

  if (!hasRole('DOCTOR', 'ADMIN')) {
    return (
      <div className="card p-8 text-center text-gray-500">
        This screen is for doctors only.
      </div>
    );
  }

  return (
    <div className="space-y-4 w-full max-w-6xl mx-auto">
      <div>
        <h1 className="page-title">My appointment patients</h1>
        <p className="page-subtitle">
          Only patients assigned to you. Select one to record the session.
        </p>
      </div>

      {!user?.staffProfileId && (
        <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-sm flex gap-2">
          <AlertCircle className="w-5 h-5 shrink-0" />
          Your login is not linked to a staff profile. Ask admin to link your user to a doctor staff record.
        </div>
      )}

      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm flex gap-2">
          <AlertCircle className="w-5 h-5 shrink-0" /> {error}
        </div>
      )}

      <div className="card p-3 space-y-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {([
            { id: 'ALL', label: 'All' },
            { id: 'TODAY', label: 'Today' },
            { id: 'TOMORROW', label: 'Tomorrow' },
            { id: 'WEEK', label: 'Next 7 days' },
            { id: 'OVERDUE', label: 'Overdue' },
          ] as const).map((tab) => {
            const active = !exactDate && dateQuick === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setExactDate('');
                  setDateQuick(tab.id);
                }}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
          <span className="ml-auto text-xs text-gray-500">
            Showing <strong>{filtered.length}</strong> of {sessions.length}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
          <div className="relative lg:col-span-2">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              className="input pl-9 text-xs py-1.5"
              placeholder="Search patient name, ID, phone, or case..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <input
            type="date"
            className="input text-xs py-1.5"
            value={exactDate}
            onChange={(e) => setExactDate(e.target.value)}
            title="Filter by exact date"
          />
          <select
            className="input text-xs py-1.5"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All statuses</option>
            <option value="SCHEDULED">Scheduled</option>
            <option value="COMPLETED">Completed</option>
            <option value="RESCHEDULED">Rescheduled</option>
            <option value="NO_SHOW">No show</option>
          </select>
          <div className="flex gap-1.5">
            <select
              className="input text-xs py-1.5 flex-1"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
            >
              <option value="ASC">Earliest first</option>
              <option value="DESC">Latest first</option>
              <option value="NAME">Patient A–Z</option>
            </select>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="btn-secondary text-xs px-2 py-1.5"
                title="Clear all filters"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {caseOptions.length > 1 && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-500 shrink-0">Case:</span>
            <select
              className="input text-xs py-1 max-w-xs"
              value={caseFilter}
              onChange={(e) => setCaseFilter(e.target.value)}
            >
              <option value="">All therapy cases</option>
              {caseOptions.map(([id, title]) => (
                <option key={id} value={id}>{title}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="card p-10 text-center text-gray-500">
          <Stethoscope className="w-8 h-8 mx-auto mb-2 text-gray-300" />
        No upcoming appointments assigned to you.
        </div>
      ) : (
        <ul className="space-y-2">
          {filtered.map((session) => {
            const when = formatWhen(session.scheduledAt);
            const patient = session.therapyCase?.patient;
            return (
              <li key={session.id}>
                <button
                  type="button"
                  className="card w-full text-left p-4 hover:border-blue-300 hover:bg-blue-50/40 transition-colors"
                  onClick={() => navigate(`/doctor/sessions/${session.id}`)}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex gap-3">
                      <div className="mt-0.5 rounded-full bg-slate-100 p-2 text-slate-600">
                        <User className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="font-semibold text-gray-900">{patient?.name || 'Patient'}</p>
                        <p className="text-xs text-gray-500 font-mono">{patient?.patientNumber}</p>
                        <p className="text-sm text-gray-600 mt-1">{session.therapyCase?.title}</p>
                      </div>
                    </div>
                    <div className="text-right text-sm text-gray-600 space-y-1">
                      <p className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" /> {when.date}
                      </p>
                      <p className="font-medium text-gray-900">{when.time}</p>
                      <span className={`${STATUS_BADGE[session.status] || 'badge-gray'} text-[10px]`}>
                        {session.status}
                      </span>
                    </div>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <p className="text-xs text-gray-400">
        Only sessions assigned to you appear here (today and overdue up to 14 days). Reception assigns doctors on the appointments board.
      </p>
    </div>
  );
}
