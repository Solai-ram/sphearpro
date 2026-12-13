import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ReactECharts from 'echarts-for-react';
import {
  Activity,
  AlertCircle,
  Calendar,
  FileWarning,
  Package,
  Search,
  Target,
  Users,
} from 'lucide-react';
import {
  dashboardApi,
  type TherapyPatientDashboardResponse,
} from '../../services/dashboard';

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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Activity className="w-6 h-6 text-indigo-600" /> Therapy Patient Dashboard
          </h1>
          <p className="text-sm text-gray-500">
            Treatment tracking, package utilization, attendance, goal progress, and pending SOAP reports.
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/therapy/group-sessions" className="btn-secondary text-sm">
            Group Sessions
          </Link>
          <Link to="/therapy" className="btn-secondary text-sm">
            All Cases
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-red-50 text-red-700 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {k && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="card p-4">
            <div className="flex items-center justify-between text-xs text-gray-500">
              <span>Active Cases</span>
              <Users className="w-4 h-4 text-blue-600" />
            </div>
            <div className="text-2xl font-bold text-gray-900 mt-1">{k.activeCasesCount}</div>
          </div>

          <div className="card p-4">
            <div className="flex items-center justify-between text-xs text-gray-500">
              <span>Sessions This Week</span>
              <Calendar className="w-4 h-4 text-indigo-600" />
            </div>
            <div className="text-2xl font-bold text-gray-900 mt-1">{k.sessionsThisWeekCount}</div>
          </div>

          <div className="card p-4">
            <div className="flex items-center justify-between text-xs text-gray-500">
              <span>Pending SOAP Notes</span>
              <FileWarning
                className={`w-4 h-4 ${
                  k.pendingSoapNotesCount > 0 ? 'text-amber-600' : 'text-gray-400'
                }`}
              />
            </div>
            <div
              className={`text-2xl font-bold mt-1 ${
                k.pendingSoapNotesCount > 0 ? 'text-amber-700' : 'text-gray-900'
              }`}
            >
              {k.pendingSoapNotesCount}
            </div>
          </div>

          <div className="card p-4">
            <div className="flex items-center justify-between text-xs text-gray-500">
              <span>Expiring Packages</span>
              <Package
                className={`w-4 h-4 ${
                  k.expiringPackagesCount > 0 ? 'text-rose-600' : 'text-gray-400'
                }`}
              />
            </div>
            <div
              className={`text-2xl font-bold mt-1 ${
                k.expiringPackagesCount > 0 ? 'text-rose-700' : 'text-gray-900'
              }`}
            >
              {k.expiringPackagesCount}
            </div>
          </div>

          <div className="card p-4">
            <div className="flex items-center justify-between text-xs text-gray-500">
              <span>Overall Attendance</span>
              <Target className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-2xl font-bold text-emerald-700 mt-1">
              {k.overallAttendancePercent}%
            </div>
          </div>
        </div>
      )}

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
      <div className="card p-4 flex flex-wrap items-center justify-between gap-3">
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
              className={`px-3 py-1.5 rounded-full text-xs font-medium border ${
                attentionFilter === pill.key
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-white text-gray-700 border-gray-300'
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              className="input pl-9 text-sm"
              placeholder="Search patient or case..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && load()}
            />
          </div>
          <select
            className="input text-sm"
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
      </div>

      {/* Patient Treatment Table */}
      <div className="card overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-50 text-xs text-gray-600 uppercase">
            <tr>
              <th className="px-4 py-3 text-left">Patient & Case</th>
              <th className="px-4 py-3 text-left">Package Utilization</th>
              <th className="px-4 py-3 text-left">Attendance & Goals</th>
              <th className="px-4 py-3 text-left">Next / Last Session</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-gray-500">
                  Loading therapy patients...
                </td>
              </tr>
            ) : !data || data.patients.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-gray-500">
                  No therapy patients match the current filters.
                </td>
              </tr>
            ) : (
              data.patients.map((row) => {
                const pkg = row.packageSummary;
                const pct =
                  pkg && pkg.totalSessions > 0
                    ? Math.min(100, Math.round((pkg.usedSessions / pkg.totalSessions) * 100))
                    : 0;
                return (
                  <tr key={row.caseId} className="hover:bg-gray-50/60">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-gray-900">
                        {row.patient.name}{' '}
                        <span className="text-xs font-mono text-gray-500">
                          ({row.patient.patientNumber})
                        </span>
                      </div>
                      <div className="text-xs text-gray-600">
                        {row.title} • {row.therapyType}
                        {row.clinician ? ` • ${row.clinician.name}` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3 min-w-[180px]">
                      {pkg ? (
                        <div className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="text-gray-700">
                              {pkg.usedSessions}/{pkg.totalSessions} used
                            </span>
                            <span
                              className={
                                pkg.isExpiringSoon
                                  ? 'text-rose-700 font-semibold'
                                  : 'text-gray-500'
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
                        <span className="text-xs text-gray-400">No package</span>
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
                      <div className="text-gray-600">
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
                        <span className="inline-block px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-medium">
                          {row.pendingSoapCount} SOAP pending
                        </span>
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
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

