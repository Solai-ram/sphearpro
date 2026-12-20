import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ReactECharts from 'echarts-for-react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Clock,
  FileWarning,
  Stethoscope,
  Users,
} from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import {
  DateRangeFilter,
  rangeForPeriod,
  type DateRangeValue,
} from '../../components/DateRangeFilter';
import {
  dashboardApi,
  type DoctorPerformanceResponse,
} from '../../services/dashboard';
import {
  PageHeader,
  StatCard,
  StatGridSkeleton,
  StatusBadge,
} from '../../components/ui';

export function DoctorDashboardPage() {
  const { user } = useAuth();
  const isAdmin = (user?.roles || []).includes('ADMIN');

  const [range, setRange] = useState<DateRangeValue>(() => rangeForPeriod('monthly'));
  const [doctors, setDoctors] = useState<
    Array<{
      id: string;
      name: string;
      staffType: string;
      qualification?: string | null;
      specialization?: string | null;
    }>
  >([]);
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>(isAdmin ? 'all' : '');
  const [data, setData] = useState<DoctorPerformanceResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    dashboardApi
      .getDoctors()
      .then((list) => {
        setDoctors(list);
        if (!isAdmin && list.length > 0) {
          setSelectedDoctorId(list[0].id);
        }
      })
      .catch(() => {});
  }, [isAdmin]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    dashboardApi
      .getDoctorPerformance({
        doctorId: isAdmin ? selectedDoctorId || 'all' : undefined,
        period: range.period,
        startDate: range.startDate,
        endDate: range.endDate,
      })
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load doctor dashboard');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isAdmin, selectedDoctorId, range]);

  const k = data?.kpis;

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          data?.doctor
            ? `${data.doctor.name} — Performance Dashboard`
            : 'Doctor Performance Dashboard'
        }
        subtitle={
          data?.doctor
            ? [data.doctor.qualification, data.doctor.specialization, data.doctor.registrationNumber]
                .filter(Boolean)
                .join(' • ') || 'Individual clinician statistics & session queue'
            : 'Clinic-wide doctor statistics, consultation counts, and SOAP completion'
        }
        icon={<Stethoscope className="w-6 h-6 text-indigo-600" />}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            {isAdmin && (
              <select
                className="input text-sm w-auto"
                value={selectedDoctorId}
                onChange={(e) => setSelectedDoctorId(e.target.value)}
              >
                <option value="all">All Doctors (Overview)</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.staffType})
                  </option>
                ))}
              </select>
            )}
            <DateRangeFilter value={range} onChange={setRange} />
          </div>
        }
      />

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && !data ? (
        <StatGridSkeleton count={5} />
      ) : data && k ? (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <StatCard
              label="Unique Patients"
              value={k.uniquePatientsSeen}
              hint={`${k.newPatientsCount} new • ${k.repeatPatientsCount} repeat`}
              icon={<Users className="w-4 h-4" />}
              tone="info"
            />
            <StatCard
              label="OP Consultations"
              value={k.opConsultationsCount}
              hint={`${k.appointmentsCount} scheduled appts`}
              icon={<Stethoscope className="w-4 h-4" />}
              tone="primary"
            />
            <StatCard
              label="Therapy Sessions"
              value={`${k.therapySessions.completed}/${k.therapySessions.total}`}
              hint={`${k.therapySessions.completionRatePercent}% completion • ${k.activeTherapyCasesCount} active cases`}
              icon={<Activity className="w-4 h-4" />}
              tone="success"
            />
            <StatCard
              label="Pending SOAP Sign"
              value={k.pendingSoapNotesCount}
              hint={`${k.signedSoapNotesCount} signed & locked`}
              icon={<FileWarning className="w-4 h-4" />}
              tone={k.pendingSoapNotesCount > 0 ? 'warning' : 'neutral'}
            />
            <StatCard
              label="Avg Session Duration"
              value={k.avgActualDurationMinutes != null ? `${k.avgActualDurationMinutes} min` : '—'}
              hint={`Goals achieved: ${data.goalOutcomes.achieved}`}
              icon={<Clock className="w-4 h-4" />}
              tone="primary"
            />
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="card p-4 lg:col-span-2">
              <h3 className="text-sm font-semibold text-gray-900 mb-2">
                Consultations & Therapy Sessions Trend
              </h3>
              {data.charts.dailyTrend.length === 0 ? (
                <div className="h-56 flex items-center justify-center text-xs text-gray-400">
                  No consultations or sessions in selected period
                </div>
              ) : (
                <ReactECharts
                  style={{ height: 240 }}
                  option={{
                    tooltip: { trigger: 'axis' },
                    legend: { bottom: 0 },
                    xAxis: {
                      type: 'category',
                      data: data.charts.dailyTrend.map((d) => d.date),
                    },
                    yAxis: { type: 'value', minInterval: 1 },
                    series: [
                      {
                        name: 'OP Consultations',
                        type: 'bar',
                        data: data.charts.dailyTrend.map((d) => d.opConsultations),
                      },
                      {
                        name: 'Therapy Completed',
                        type: 'bar',
                        data: data.charts.dailyTrend.map((d) => d.therapyCompleted),
                      },
                      {
                        name: 'Therapy Scheduled',
                        type: 'line',
                        smooth: true,
                        data: data.charts.dailyTrend.map((d) => d.therapyTotal),
                      },
                    ],
                  }}
                />
              )}
            </div>

            <div className="card p-4">
              <h3 className="text-sm font-semibold text-gray-900 mb-2">
                Session Outcome & Goal Mix
              </h3>
              <ReactECharts
                style={{ height: 240 }}
                option={{
                  tooltip: { trigger: 'item' },
                  legend: { bottom: 0 },
                  series: [
                    {
                      type: 'pie',
                      radius: ['42%', '68%'],
                      data: data.charts.sessionStatusMix.filter((x) => x.value > 0),
                      label: { show: false },
                    },
                  ],
                }}
              />
            </div>
          </div>

          {/* Admin All-Doctors Comparison Table */}
          {isAdmin && data.scope === 'ALL_DOCTORS' && data.doctorComparison.length > 0 && (
            <div className="card overflow-x-auto">
              <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-gray-900">
                  All Doctors Performance Comparison
                </h3>
                <span className="text-xs text-gray-500">
                  Click any doctor to view their dedicated dashboard
                </span>
              </div>
              <table className="min-w-full text-sm">
                <thead className="bg-gray-50 text-xs text-gray-600 uppercase">
                  <tr>
                    <th className="px-4 py-2.5 text-left">Doctor / Clinician</th>
                    <th className="px-4 py-2.5 text-right">Patients</th>
                    <th className="px-4 py-2.5 text-right">OP Visits</th>
                    <th className="px-4 py-2.5 text-right">Therapy (Done/Total)</th>
                    <th className="px-4 py-2.5 text-right">Completion</th>
                    <th className="px-4 py-2.5 text-right">SOAP (Signed/Pending)</th>
                    <th className="px-4 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {data.doctorComparison.map((doc) => (
                    <tr key={doc.doctorId} className="hover:bg-gray-50">
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-gray-900">{doc.name}</div>
                        <div className="text-xs text-gray-500">
                          {[doc.staffType, doc.qualification, doc.specialization]
                            .filter(Boolean)
                            .join(' • ')}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-right font-medium">{doc.uniquePatients}</td>
                      <td className="px-4 py-2.5 text-right">{doc.opConsultations}</td>
                      <td className="px-4 py-2.5 text-right">
                        {doc.sessionsCompleted}/{doc.sessionsTotal}
                      </td>
                      <td className="px-4 py-2.5 text-right">{doc.completionRatePercent}%</td>
                      <td className="px-4 py-2.5 text-right">
                        <span className="text-emerald-700 font-medium">{doc.signedSoapCount}</span> /{' '}
                        <span
                          className={
                            doc.pendingSoapCount > 0 ? 'text-amber-700 font-semibold' : 'text-gray-500'
                          }
                        >
                          {doc.pendingSoapCount}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedDoctorId(doc.doctorId)}
                          className="btn-secondary text-xs"
                        >
                          View Dashboard
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Action Queues: Today's Sessions & Unsigned SOAP Notes */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-gray-900">Today's Therapy Queue</h3>
                <Link to="/doctor/sessions" className="text-xs text-indigo-600 hover:underline">
                  All sessions
                </Link>
              </div>
              {data.todayQueue.length === 0 ? (
                <p className="text-xs text-gray-500 py-4 text-center">No sessions scheduled today.</p>
              ) : (
                <div className="divide-y">
                  {data.todayQueue.map((item) => (
                    <div key={item.sessionId} className="py-2 flex items-center justify-between gap-2 text-xs">
                      <div>
                        <p className="font-medium text-gray-900">
                          {item.patientName} ({item.patientNumber})
                        </p>
                        <p className="text-gray-500">
                          {new Date(item.scheduledAt).toLocaleTimeString('en-IN', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}{' '}
                          • {item.caseTitle} {item.doctorName ? `• ${item.doctorName}` : ''}
                        </p>
                      </div>
                      <Link to={`/doctor/sessions/${item.sessionId}`} className="btn-secondary text-xs">
                        Open
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card p-4 space-y-3">
              <h3 className="text-sm font-semibold text-gray-900 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-amber-600" />
                Completed Sessions Pending SOAP Sign & Lock
              </h3>
              {data.pendingSoapSessions.length === 0 ? (
                <p className="text-xs text-gray-500 py-4 text-center">
                  All completed sessions have signed SOAP reports.
                </p>
              ) : (
                <div className="divide-y">
                  {data.pendingSoapSessions.map((item) => (
                    <div key={item.sessionId} className="py-2 flex items-center justify-between gap-2 text-xs">
                      <div>
                        <p className="font-medium text-[var(--text)]">
                          {item.patientName} ({item.patientNumber})
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 text-[var(--muted)] mt-0.5">
                          <span>{new Date(item.scheduledAt).toLocaleDateString('en-IN')} • {item.caseTitle}</span>
                          <StatusBadge tone="warning">{item.noteStatus}</StatusBadge>
                        </div>
                      </div>
                      <Link to={`/doctor/sessions/${item.sessionId}`} className="btn-primary text-xs">
                        Sign SOAP
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

