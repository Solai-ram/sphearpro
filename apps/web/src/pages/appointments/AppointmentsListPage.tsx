import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { AlertCircle, Calendar, UserRound } from 'lucide-react';
import { appointmentsApi } from '../../services/appointments';
import type { TherapySession } from '../../types/therapy';
import { useAuth } from '../../auth/AuthContext';
import { CardSkeleton, EmptyState, PageHeader, SearchInput, StatusBadge } from '../../components/ui';

type PatientGroup = {
  patientId: string;
  name: string;
  patientNumber: string;
  sessions: TherapySession[];
};

type DateFilter = 'today' | 'tomorrow' | 'custom';

function ymd(iso: string | Date) {
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function addDays(base: Date, days: number) {
  const next = new Date(base);
  next.setDate(next.getDate() + days);
  return next;
}

function dayBounds(dateKey: string) {
  const start = new Date(`${dateKey}T00:00:00`);
  const end = new Date(`${dateKey}T23:59:59.999`);
  return { startDate: start.toISOString(), endDate: end.toISOString() };
}

function formatFilterLabel(dateKey: string) {
  return new Date(`${dateKey}T12:00:00`).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

export function AppointmentsListPage() {
  const { user } = useAuth();
  const isDoctorOnly = user?.staffType === 'DOCTOR' && !(user.roles || []).includes('ADMIN');

  const todayKey = ymd(new Date());
  const tomorrowKey = ymd(addDays(new Date(), 1));

  const [sessions, setSessions] = useState<TherapySession[]>([]);
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState<DateFilter>('today');
  const [customDate, setCustomDate] = useState(todayKey);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const filterDate = dateFilter === 'today'
    ? todayKey
    : dateFilter === 'tomorrow'
      ? tomorrowKey
      : customDate;

  useEffect(() => {
    if (isDoctorOnly) return;
    let active = true;
    setLoading(true);
    setError(null);
    const { startDate, endDate } = dayBounds(filterDate);
    appointmentsApi.list({
      status: 'SCHEDULED',
      startDate,
      endDate,
      page: 1,
      limit: 300,
    })
      .then((result) => {
        if (active) setSessions(result.data || []);
      })
      .catch((loadError) => {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Failed to load upcoming therapy sessions');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [filterDate, isDoctorOnly]);

  const groups = useMemo(() => {
    const onDay = sessions.filter((session) => ymd(session.scheduledAt) === filterDate);
    const grouped = new Map<string, PatientGroup>();
    onDay.forEach((session) => {
      const patient = session.therapyCase?.patient;
      if (!patient) return;
      const current = grouped.get(patient.id) || {
        patientId: patient.id,
        name: patient.name,
        patientNumber: patient.patientNumber,
        sessions: [],
      };
      current.sessions.push(session);
      grouped.set(patient.id, current);
    });
    return [...grouped.values()]
      .filter((group) => `${group.name} ${group.patientNumber} ${group.sessions.map((s) => s.therapyCase?.title).join(' ')}`
        .toLowerCase().includes(search.toLowerCase()))
      .map((group) => ({
        ...group,
        sessions: [...group.sessions].sort(
          (a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime(),
        ),
      }))
      .sort((a, b) => new Date(a.sessions[0].scheduledAt).getTime() - new Date(b.sessions[0].scheduledAt).getTime());
  }, [sessions, search, filterDate]);

  if (isDoctorOnly) {
    return <Navigate to="/doctor/sessions" replace />;
  }

  return (
    <div className="max-w-7xl mx-auto space-y-4 ui-fade-in">
      <PageHeader
        icon={<UserRound className="w-4 h-4" />}
        title="Assign Doctors"
        subtitle={`Therapy patients for ${formatFilterLabel(filterDate)} — open a patient to assign doctors and slots.`}
        actions={
          <Link to="/appointments/day" className="btn-secondary text-xs sm:text-sm">
            <Calendar className="w-3.5 h-3.5 mr-1.5" />
            Day schedule
          </Link>
        }
      />

      {error && (
        <div
          className="p-3 rounded-xl border flex items-center gap-2 text-sm"
          style={{ background: 'var(--danger-soft)', borderColor: 'var(--danger)', color: 'var(--danger-text)' }}
        >
          <AlertCircle className="w-5 h-5 shrink-0" /> {error}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="segmented">
          <button
            type="button"
            className={dateFilter === 'today' ? 'is-on' : ''}
            onClick={() => setDateFilter('today')}
          >
            Today
          </button>
          <button
            type="button"
            className={dateFilter === 'tomorrow' ? 'is-on' : ''}
            onClick={() => setDateFilter('tomorrow')}
          >
            Tomorrow
          </button>
          <button
            type="button"
            className={dateFilter === 'custom' ? 'is-on' : ''}
            onClick={() => setDateFilter('custom')}
          >
            Select date
          </button>
        </div>
        {dateFilter === 'custom' && (
          <input
            type="date"
            className="input w-auto tnum"
            value={customDate}
            min={todayKey}
            onChange={(event) => setCustomDate(event.target.value || todayKey)}
          />
        )}
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search patient or therapy…"
          shortcutSlash
          className="min-w-[14rem] flex-1 max-w-md"
        />
      </div>

      {loading ? (
        <CardSkeleton rows={6} />
      ) : groups.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<UserRound className="w-5 h-5" />}
            title={`No therapy patients scheduled for ${formatFilterLabel(filterDate)}`}
            description="Try switching the date filter or opening the Day Schedule."
            action={
              <Link to="/appointments/day" className="btn-secondary text-xs">
                Open day schedule
              </Link>
            }
          />
        </div>
      ) : (
        <div className="space-y-2.5">
          {groups.map((group) => {
            const therapyTitles = [...new Set(group.sessions.map((session) => session.therapyCase?.title).filter(Boolean))];
            const initials = group.name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase() || 'P';
            return (
              <div
                key={group.patientId}
                className="card flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:border-[var(--primary)] transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span
                    className="h-9 w-9 rounded-full inline-flex items-center justify-center text-xs font-bold shrink-0"
                    style={{ background: 'var(--primary-soft)', color: 'var(--primary-text)' }}
                  >
                    {initials}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-sm truncate" style={{ color: 'var(--text)' }}>{group.name}</p>
                      <span className="text-[11px] font-mono tnum" style={{ color: 'var(--muted)' }}>{group.patientNumber}</span>
                    </div>
                    <p className="text-xs truncate mt-0.5" style={{ color: 'var(--muted)' }}>{therapyTitles.join(', ')}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <StatusBadge tone="primary" className="tnum">
                    {group.sessions.length} session{group.sessions.length === 1 ? '' : 's'}
                  </StatusBadge>
                  <Link
                    to={`/patients/${group.patientId}/history`}
                    className="btn-secondary text-xs py-1.5 px-2.5 min-h-0 h-8 whitespace-nowrap"
                  >
                    History
                  </Link>
                  <Link
                    to={`/appointments/assign/${group.patientId}?date=${filterDate}`}
                    className="btn-primary text-xs py-1.5 px-3 min-h-0 h-8 inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <UserRound className="w-3.5 h-3.5" />
                    Assign Doctor
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
