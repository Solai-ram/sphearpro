import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ReactECharts from 'echarts-for-react';
import {
  Activity,
  AlertCircle,
  Calendar,
  FileWarning,
  Package,
  Target,
  Users,
} from 'lucide-react';
import {
  dashboardApi,
  type TherapyPatientDashboardResponse,
} from '../../services/dashboard';
import {
  EmptyState,
  FilterBar,
  PageHeader,
  SearchInput,
  StatCard,
  StatGridSkeleton,
  StatusBadge,
  TableSkeleton,
} from '../../components/ui';

export function TherapyPatientDashboardPage() {
  const [data, setData] = useState<TherapyPatientDashboardResponse | null>(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ACTIVE');
  const [attentionFilter, setAttentionFilter] = useState<'all' | 'pending_soap' | 'expiring_package' | 'low_attendance'>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await dashboardApi.getTherapyPatients({
        search: search.trim() || undefined,
        status: status || undefined,
        attentionFilter: attentionFilter === 'all' ? undefined : attentionFilter,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load therapy patient dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [status, attentionFilter]);

  const k = data?.kpis;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Therapy Patient Dashboard"
        subtitle="Treatment tracking, package utilization, attendance, goal progress, and pending SOAP reports."
        icon={<Activity className="w-6 h-6 text-indigo-600" />}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link to="/therapy/group-sessions" className="btn-secondary text-sm">
              Group Sessions
            </Link>
            <Link to="/therapy" className="btn-secondary text-sm">
              All Cases
            </Link>
          </div>
        }
      />

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && !k ? (
        <StatGridSkeleton count={5} />
      ) : k ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <StatCard
            label="Active Cases"
            value={k.activeCasesCount}
            icon={<Users className="w-4 h-4" />}
            tone="info"
          />
          <StatCard
            label="Sessions This Week"
            value={k.sessionsThisWeekCount}
            icon={<Calendar className="w-4 h-4" />}
            tone="primary"
          />
          <StatCard
            label="Pending SOAP Notes"
            value={k.pendingSoapNotesCount}
            icon={<FileWarning className="w-4 h-4" />}
            tone={k.pendingSoapNotesCount > 0 ? 'warning' : 'neutral'}
          />
          <StatCard
            label="Expiring Packages"
            value={k.expiringPackagesCount}
            icon={<Package className="w-4 h-4" />}
            tone={k.expiringPackagesCount > 0 ? 'danger' : 'neutral'}
          />
          <StatCard
            label="Overall Attendance"
            value={`${k.overallAttendancePercent}%`}
            icon={<Target className="w-4 h-4" />}
            tone="success"
          />
        </div>
      ) : null}

      {/* Charts */}
      {data && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="card p-4">
            <h3 className="text-sm font-semibold text-gray-900 mb-2">Active Cases by Therapy Type</h3>
            <ReactECharts
              style={{ height: 210 }}
              option={{
                tooltip: { trigger: 'item' },
                legend: { bottom: 0 },
                series: [
                  {
                    type: 'pie',
                    radius: ['42%', '68%'],
                    data: data.charts.byTherapyType,
                    label: { show: false },
                  },
                ],
              }}
            />
          </div>
          <div className="card p-4">
            <h3 className="text-sm font-semibold text-gray-900 mb-2">Goal Progress Distribution</h3>
            <ReactECharts
              style={{ height: 210 }}
              option={{
                tooltip: { trigger: 'axis' },
                xAxis: {
                  type: 'category',
                  data: data.charts.goalStatusMix.map((g) => g.name),
                },
                yAxis: { type: 'value', minInterval: 1 },
                series: [
                  {
                    type: 'bar',
                    data: data.charts.goalStatusMix.map((g) => g.value),
                  },
                ],
              }}
            />
          </div>
        </div>
      )}

      {/* Filters */}
      <FilterBar>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { key: 'all', label: 'All Patients' },
              { key: 'pending_soap', label: 'Pending SOAP' },
              { key: 'expiring_package', label: 'Expiring Package' },
              { key: 'low_attendance', label: 'Low Attendance (<75%)' },
            ] as const
          ).map((pill) => (
            <button
              key={pill.key}
              type="button"
              onClick={() => setAttentionFilter(pill.key)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                attentionFilter === pill.key
                  ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                  : 'bg-[var(--surface)] text-[var(--text)] border-[var(--border)] hover:bg-[var(--surface-muted)]'
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 ml-auto">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search patient or case..."
            className="w-56"
          />
          <select
            className="input text-sm w-auto"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="ACTIVE">Active</option>
            <option value="COMPLETED">Completed</option>
            <option value="DISCONTINUED">Discontinued</option>
          </select>
          <button type="button" onClick={load} className="btn-secondary text-sm">
            Search
          </button>
        </div>
      </FilterBar>

      {/* Patient Treatment Table */}
      <div className="card overflow-x-auto">
        {loading ? (
          <div className="p-4">
            <TableSkeleton rows={5} cols={5} />
          </div>
        ) : !data || data.patients.length === 0 ? (
          <EmptyState
            icon={<Activity className="w-5 h-5" />}
            title="No matching therapy patients"
            description="No therapy patients match the current status or attention filters."
          />
        ) : (
        <table className="min-w-full text-sm">
          <thead className="bg-[var(--surface-muted)] text-xs text-[var(--muted)] uppercase">
            <tr>
              <th className="px-4 py-3 text-left">Patient & Case</th>
              <th className="px-4 py-3 text-left">Package Utilization</th>
              <th className="px-4 py-3 text-left">Attendance & Goals</th>
              <th className="px-4 py-3 text-left">Next / Last Session</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
              {data.patients.map((row) => {
                const pkg = row.packageSummary;
                const pct =
                  pkg && pkg.totalSessions > 0
                    ? Math.min(100, Math.round((pkg.usedSessions / pkg.totalSessions) * 100))
                    : 0;
                return (
                  <tr key={row.caseId} className="hover:bg-[var(--surface-muted)]/60">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[var(--text)]">
                        {row.patient.name}{' '}
                        <span className="text-xs font-mono text-[var(--muted)]">
                          ({row.patient.patientNumber})
                        </span>
                      </div>
                      <div className="text-xs text-[var(--muted)]">
                        {row.title} • {row.therapyType}
                        {row.clinician ? ` • ${row.clinician.name}` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3 min-w-[180px]">
                      {pkg ? (
                        <div className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="text-[var(--text)]">
                              {pkg.usedSessions}/{pkg.totalSessions} used
                            </span>
                            <span
                              className={
                                pkg.isExpiringSoon
                                  ? 'text-rose-700 font-semibold'
                                  : 'text-[var(--muted)]'
                              }
                            >
                              {pkg.remainingSessions} left
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                pkg.isExpiringSoon ? 'bg-rose-500' : 'bg-indigo-600'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs text-[var(--muted)]">No package</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs space-y-1">
                      <div>
                        Attendance:{' '}
                        <strong
                          className={
                            row.attendance.attendancePercent < 75
                              ? 'text-rose-700'
                              : 'text-emerald-700'
                          }
                        >
                          {row.attendance.attendancePercent}%
                        </strong>{' '}
                        ({row.attendance.attended}/{row.attendance.totalFinished})
                      </div>
                      <div className="text-[var(--muted)]">
                        Goals: {row.goalsSummary.achievedStgs}/{row.goalsSummary.totalStgs} achieved
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs space-y-1">
                      <div>
                        Next:{' '}
                        {row.nextSession
                          ? new Date(row.nextSession.scheduledAt).toLocaleString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : 'Not scheduled'}
                      </div>
                      {row.pendingSoapCount > 0 && (
                        <StatusBadge tone="warning">
                          {row.pendingSoapCount} SOAP pending
                        </StatusBadge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                      <Link
                        to={`/therapy/${row.caseId}?tab=goals`}
                        className="btn-secondary text-xs"
                      >
                        Goals & Summary
                      </Link>
                      {row.lastCompletedSession && row.pendingSoapCount > 0 && (
                        <Link
                          to={`/doctor/sessions/${row.lastCompletedSession.id}`}
                          className="btn-primary text-xs"
                        >
                          Sign SOAP
                        </Link>
                      )}
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
        )}
      </div>
    </div>
  );
}

