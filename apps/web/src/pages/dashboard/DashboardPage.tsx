import { useEffect, useMemo, useState } from 'react';
import {
  Users,
  Pill,
  DollarSign,
  Clock,
  Loader2,
  AlertCircle,
  Package,
  Brain,
  Stethoscope,
  Sparkles,
  Percent,
  CheckCircle2,
  SlidersHorizontal,
  BarChart2,
  ChevronRight,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { dashboardApi, type DashboardCharts, type DashboardMetrics } from '../../services/dashboard';
import { useAuth } from '../../auth/AuthContext';
import { DASHBOARD_WIDGETS, primaryAppRole, type AppRole } from '../../auth/rbac';
import { DateRangeFilter, periodCaption, rangeForPeriod, type DateRangeValue } from '../../components/DateRangeFilter';
import {
  CardSkeleton,
  EmptyState,
  StatCard,
  StatGridSkeleton,
  StatusBadge,
  type StatTone,
} from '../../components/ui';
import {
  AttendanceDonut,
  OpCasesChart,
  RevenueMixChart,
  RevenueSessionsChart,
} from './DashboardCharts';

function rupees(value?: number) {
  return `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

function time(value: string) {
  return new Date(value).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

const CAPTION: Record<AppRole, string> = {
  ADMIN: 'Clinic operations at a glance',
  DOCTOR: 'Your therapy appointments overview',
  RECEPTIONIST: 'Appointments and patient registration',
  BILLING: 'Collections and outstanding',
  INVENTORY: 'Stock health and alerts',
};

function widgetCard(key: string, stats: DashboardMetrics | null, when: string) {
  const map: Record<string, { label: string; value: string | number; icon: typeof Users; href: string; tone: StatTone; hint?: string }> = {
    total_patients: { label: 'Total patients', value: (stats?.totalPatients || 0).toLocaleString('en-IN'), icon: Users, href: '/patients', tone: 'primary', hint: 'Active registry' },
    today_op: { label: `OP cases ${when}`, value: (stats?.todayOpCases || 0).toLocaleString('en-IN'), icon: Stethoscope, href: '/patients', tone: 'info' },
    active_therapy: { label: 'Active therapy', value: (stats?.activeTherapyCases || 0).toLocaleString('en-IN'), icon: Pill, href: '/therapy', tone: 'primary' },
    today_revenue: { label: `Revenue ${when}`, value: rupees(stats?.todayRevenue), icon: DollarSign, href: '/billing', tone: 'success' },
    outstanding: { label: 'Outstanding', value: rupees(stats?.outstanding), icon: DollarSign, href: '/billing', tone: 'danger', hint: 'Unpaid invoices' },
    low_stock: { label: 'Low stock', value: stats?.lowStockCount || 0, icon: Package, href: '/inventory', tone: (stats?.lowStockCount || 0) > 0 ? 'warning' : 'success' },
    ai_usage: { label: `AI requests ${when}`, value: stats?.aiRequestsToday || 0, icon: Brain, href: '/ai', tone: 'info' },
    total_discount: { label: `Discount ${when}`, value: rupees(stats?.totalDiscount), icon: Percent, href: '/billing', tone: 'warning', hint: 'Total discount given' },
  };
  return map[key];
}

function quickActions(role: AppRole) {
  const register = { to: '/patients/new?intent=op', label: 'New OP registration', icon: Users, primary: true };
  const therapy = { to: '/therapy/new', label: 'Therapy registration', icon: Pill, primary: false };
  const invoice = { to: '/billing/new', label: 'Generate invoice', icon: DollarSign, primary: true };
  const cashDrawer = { to: '/billing/cash-drawer', label: 'Cash drawer', icon: DollarSign, primary: false };
  const stock = { to: '/inventory', label: 'Inventory', icon: Package, primary: true };
  const daySchedule = { to: '/appointments/day', label: 'Day schedule', icon: Clock, primary: false };
  const appointments = { to: '/appointments', label: 'Assign doctors', icon: Stethoscope, primary: true };

  switch (role) {
    case 'DOCTOR':
      return [
        { to: '/doctor/dashboard', label: 'My performance', icon: Stethoscope, primary: true },
        { to: '/doctor/sessions', label: 'My sessions', icon: Clock, primary: false },
        { to: '/appointments/day', label: 'Day schedule', icon: Clock, primary: false },
      ];
    case 'RECEPTIONIST':
      return [register, appointments, daySchedule, cashDrawer];
    case 'BILLING':
      return [invoice, cashDrawer, { to: '/patients/lookup', label: 'Patient search', icon: Users, primary: false }];
    case 'INVENTORY':
      return [stock, { to: '/inventory/movements', label: 'Stock entry', icon: Package, primary: false }];
    default:
      return [
        register,
        therapy,
        daySchedule,
        invoice,
        cashDrawer,
        { to: '/doctor/dashboard', label: 'Doctor dashboard', icon: Stethoscope, primary: false },
      ];
  }
}

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function DashboardPage() {
  const { user } = useAuth();
  const role = primaryAppRole(user?.roles, user?.staffType) || 'DOCTOR';
  const [range, setRange] = useState<DateRangeValue>(() => rangeForPeriod('daily'));
  const [stats, setStats] = useState<DashboardMetrics | null>(null);
  const [charts, setCharts] = useState<DashboardCharts | null>(null);
  const [schedule, setSchedule] = useState<{ sessions: any[] }>({ sessions: [] });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const when = useMemo(() => periodCaption(range), [range]);
  const allowedKeys = DASHBOARD_WIDGETS[role];
  const showSchedule = ['ADMIN', 'DOCTOR', 'RECEPTIONIST'].includes(role);
  const showFinanceCharts = ['ADMIN', 'BILLING'].includes(role);
  const showClinicalCharts = ['ADMIN', 'DOCTOR', 'RECEPTIONIST'].includes(role);
  const actions = quickActions(role);
  const firstName = user?.name?.split(' ')[0] || 'there';

  useEffect(() => {
    const load = async () => {
      setIsLoading(true);
      try {
        const [metrics, today, chartData] = await Promise.all([
          dashboardApi.getStats(range),
          showSchedule ? dashboardApi.getToday(range) : Promise.resolve({ sessions: [] }),
          dashboardApi.getCharts(range),
        ]);
        setStats(metrics);
        setSchedule({ sessions: today.sessions || [] });
        setCharts(chartData);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load dashboard');
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, [range.period, range.startDate, range.endDate, showSchedule]);

  if (isLoading && !stats) {
    return (
      <div className="max-w-7xl mx-auto space-y-4 ui-fade-in">
        <div className="ui-skeleton h-28 w-full rounded-2xl" />
        <StatGridSkeleton count={4} />
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
          <CardSkeleton rows={5} className="xl:col-span-2" />
          <CardSkeleton rows={5} />
        </div>
      </div>
    );
  }

  const cards = allowedKeys
    .map((key) => widgetCard(key, stats, when))
    .filter((card): card is NonNullable<ReturnType<typeof widgetCard>> => Boolean(card));

  return (
    <div className="max-w-7xl mx-auto space-y-4 ui-fade-in">
      {/* Compact modern greeting header */}
      <section
        className="rounded-2xl border p-4 sm:p-5 relative overflow-hidden"
        style={{
          background: 'var(--surface)',
          borderColor: 'var(--border)',
          boxShadow: 'var(--shadow-sm)',
        }}
      >
        <div
          className="absolute -right-12 -top-16 w-48 h-48 rounded-full blur-3xl pointer-events-none opacity-25"
          style={{ background: 'var(--primary)' }}
        />
        <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="min-w-0">
            <p
              className="text-[11px] font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-1.5"
              style={{ color: 'var(--primary)' }}
            >
              <Sparkles className="w-3.5 h-3.5" />
              {CAPTION[role]}
            </p>
            <h1 className="mt-1 text-xl sm:text-2xl font-semibold tracking-tight" style={{ color: 'var(--text)' }}>
              {greeting()}, {firstName}
            </h1>
            <p className="mt-0.5 text-xs sm:text-[13px]" style={{ color: 'var(--muted)' }}>
              Live pulse for <span className="font-medium" style={{ color: 'var(--text)' }}>{when}</span>
              {charts?.totals ? (
                <>
                  {' · '}
                  <span className="tnum font-semibold" style={{ color: 'var(--text)' }}>
                    ₹{charts.totals.revenue.toLocaleString('en-IN')}
                  </span>{' '}
                  collected in trend window
                </>
              ) : null}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {role === 'ADMIN' && (
              <Link to="/dashboard-builder" className="btn-secondary text-xs sm:text-sm">
                <SlidersHorizontal className="w-3.5 h-3.5 mr-1.5" />
                Customize
              </Link>
            )}
            {['ADMIN', 'BILLING', 'INVENTORY'].includes(role) && (
              <Link to="/reports" className="btn-primary text-xs sm:text-sm">
                <BarChart2 className="w-3.5 h-3.5 mr-1.5" />
                Reports
              </Link>
            )}
          </div>
        </div>

        <div
          className="relative mt-4 pt-3.5 border-t flex flex-wrap items-center justify-between gap-2"
          style={{ borderColor: 'var(--border)' }}
        >
          <DateRangeFilter value={range} onChange={setRange} />
          {isLoading && <Loader2 className="w-4 h-4 animate-spin" style={{ color: 'var(--primary)' }} />}
        </div>
      </section>

      {error && (
        <div
          className="p-3 rounded-xl border text-sm flex items-center gap-2"
          style={{ background: 'var(--danger-soft)', borderColor: 'var(--danger)', color: 'var(--danger-text)' }}
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* KPI Bento Grid */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        {cards.map((card) => (
          <Link key={card.label} to={card.href} className="block focus:outline-none focus:ring-2 rounded-[var(--radius)]">
            <StatCard
              label={card.label}
              value={card.value}
              hint={card.hint}
              tone={card.tone}
              icon={<card.icon className="w-4 h-4" />}
              className="h-full hover:border-[var(--primary)]"
            />
          </Link>
        ))}
        {role === 'ADMIN' && typeof stats?.newPatients === 'number' && range.period !== 'daily' && (
          <StatCard
            label={`New patients ${when}`}
            value={stats.newPatients.toLocaleString('en-IN')}
            tone="info"
            icon={<Users className="w-4 h-4" />}
          />
        )}
      </div>

      {/* Charts */}
      {(showFinanceCharts || showClinicalCharts) && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
          <div className="card p-4 sm:p-5 xl:col-span-2">
            <div className="mb-1">
              <h2 className="text-sm font-semibold" style={{ color: 'var(--text)' }}>Revenue &amp; sessions</h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                {range.period === 'daily' ? 'Last 7 days trend' : `Trend for ${when}`}
              </p>
            </div>
            <RevenueSessionsChart charts={charts} />
          </div>

          <div className="card p-4 sm:p-5">
            <h2 className="text-sm font-semibold" style={{ color: 'var(--text)' }}>Attendance mix</h2>
            <p className="text-xs mt-0.5 mb-1" style={{ color: 'var(--muted)' }}>Therapy check-ins in range</p>
            <AttendanceDonut charts={charts} />
          </div>

          {showClinicalCharts && (
            <div className="card p-4 sm:p-5">
              <h2 className="text-sm font-semibold" style={{ color: 'var(--text)' }}>OP registrations</h2>
              <p className="text-xs mt-0.5 mb-1" style={{ color: 'var(--muted)' }}>New OP cases by day</p>
              <OpCasesChart charts={charts} />
            </div>
          )}

          {showFinanceCharts && (
            <div className={`card p-4 sm:p-5 ${showClinicalCharts ? 'xl:col-span-2' : 'xl:col-span-3'}`}>
              <h2 className="text-sm font-semibold" style={{ color: 'var(--text)' }}>Revenue by service</h2>
              <p className="text-xs mt-0.5 mb-1" style={{ color: 'var(--muted)' }}>Billed mix across OP, therapy &amp; products</p>
              <RevenueMixChart charts={charts} />
            </div>
          )}
        </div>
      )}

      {/* Schedule & Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {showSchedule && (
          <div className="card p-4 sm:p-5 lg:col-span-2">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="text-sm font-semibold flex items-center gap-2" style={{ color: 'var(--text)' }}>
                  <Clock className="w-4 h-4" style={{ color: 'var(--primary)' }} />
                  Therapy schedule
                </h2>
                <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>Upcoming visits {when}</p>
              </div>
              <Link
                to="/appointments/day"
                className="text-xs font-semibold inline-flex items-center gap-0.5 hover:underline"
                style={{ color: 'var(--primary)' }}
              >
                View all <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {schedule.sessions.length === 0 ? (
              <EmptyState
                compact
                icon={<Clock className="w-5 h-5" />}
                title={`No therapy sessions ${when}`}
                description="Scheduled patient visits will appear here automatically."
              />
            ) : (
              <div className="space-y-2">
                {schedule.sessions.map((session) => (
                  <div
                    key={session.id}
                    className="flex items-center gap-3 p-2.5 rounded-xl border transition-colors hover:border-[var(--primary)]"
                    style={{ background: 'var(--surface-muted)', borderColor: 'var(--border)' }}
                  >
                    <div
                      className="w-16 shrink-0 rounded-lg border px-1.5 py-1 text-center"
                      style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
                    >
                      <p className="text-[10px] uppercase tracking-wide font-semibold" style={{ color: 'var(--muted)' }}>
                        {new Date(session.scheduledAt).toLocaleDateString('en-IN', { month: 'short' })}
                      </p>
                      <p className="tnum text-sm font-bold leading-tight" style={{ color: 'var(--text)' }}>
                        {new Date(session.scheduledAt).toLocaleDateString('en-IN', { day: '2-digit' })}
                      </p>
                      <p className="tnum text-[10.5px] font-semibold" style={{ color: 'var(--primary)' }}>
                        {time(session.scheduledAt)}
                      </p>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold truncate" style={{ color: 'var(--text)' }}>
                        {session.therapyCase?.patient?.name}
                      </p>
                      <p className="text-xs truncate" style={{ color: 'var(--muted)' }}>
                        {session.therapyCase?.title}
                      </p>
                    </div>
                    <StatusBadge tone="primary">Therapy</StatusBadge>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className={`card p-4 sm:p-5 ${showSchedule ? '' : 'lg:col-span-3'}`}>
          <h2 className="text-sm font-semibold" style={{ color: 'var(--text)' }}>Quick actions</h2>
          <p className="text-xs mt-0.5 mb-3" style={{ color: 'var(--muted)' }}>Jump into frequent workflows</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
            {actions.map((action) => (
              <Link
                key={action.to}
                to={action.to}
                className={`${action.primary ? 'btn-primary' : 'btn-outline'} w-full !justify-between text-xs sm:text-sm`}
              >
                <span className="inline-flex items-center gap-2">
                  <action.icon className="w-4 h-4 shrink-0" />
                  <span>{action.label}</span>
                </span>
                <ChevronRight className="w-3.5 h-3.5 opacity-60 shrink-0" />
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Low-stock Alerts */}
      {(role === 'ADMIN' || role === 'INVENTORY') && (
        <div className="card p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-sm font-semibold flex items-center gap-2" style={{ color: 'var(--text)' }}>
                <Package className="w-4 h-4" style={{ color: 'var(--warning)' }} />
                Low-stock alerts
                {(stats?.lowStockCount || 0) > 0 && (
                  <StatusBadge tone="warning">{stats?.lowStockCount}</StatusBadge>
                )}
              </h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                Active inventory items at or below reorder threshold
              </p>
            </div>
            <div className="flex items-center gap-2.5 text-xs font-medium">
              <Link to="/inventory/stock" className="hover:underline" style={{ color: 'var(--primary)' }}>
                Stock report
              </Link>
              <Link to="/inventory/movements" className="btn-secondary text-xs py-1 px-2.5 min-h-0 h-8">
                Restock
              </Link>
            </div>
          </div>

          {!stats?.lowStockItems?.length ? (
            <div
              className="flex items-center gap-2 text-xs sm:text-sm rounded-xl border px-3.5 py-2.5"
              style={{ background: 'var(--success-soft)', borderColor: 'transparent', color: 'var(--success-text)' }}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>All active inventory items are above their low-stock threshold.</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2.5">
              {stats.lowStockItems.map((item) => (
                <Link
                  key={item.id}
                  to="/inventory/movements"
                  className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-colors hover:border-[var(--warning)]"
                  style={{ background: 'var(--warning-soft)', borderColor: 'var(--border)' }}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate" style={{ color: 'var(--text)' }}>{item.name}</p>
                    <p className="text-[11px] truncate" style={{ color: 'var(--muted)' }}>
                      {item.sku ? `${item.sku} · ` : ''}Threshold: {item.lowStockThreshold} {item.unit || 'units'}
                    </p>
                  </div>
                  <StatusBadge tone={item.stock <= 0 ? 'danger' : 'warning'} className="tnum">
                    {item.stock} left
                  </StatusBadge>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
