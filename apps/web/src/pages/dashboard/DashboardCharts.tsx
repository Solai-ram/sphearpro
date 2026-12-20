import { useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { BarChart3 } from 'lucide-react';
import type { DashboardCharts } from '../../services/dashboard';
import { useTheme } from '../../theme/ThemeProvider';
import { EmptyState } from '../../components/ui';

const ATTENDANCE_LABEL: Record<string, string> = {
  PRESENT: 'Present',
  LATE: 'Late',
  ABSENT: 'Absent',
  CANCELLED: 'Cancelled',
  RESCHEDULED: 'Rescheduled',
};

const TYPE_LABEL: Record<string, string> = {
  OP_CONSULTATION: 'OP',
  OP_VISIT: 'OP',
  THERAPY_SESSION: 'Therapy',
  THERAPY_PACKAGE: 'Package',
  LAB_TEST: 'Audio',
  PRODUCT: 'Product',
  OTHER: 'Other',
};

function useChartColors() {
  const { theme } = useTheme();
  return useMemo(() => {
    const dark = theme === 'midnight';
    const primary =
      theme === 'emerald-care'
        ? '#059669'
        : theme === 'sunset-coral'
          ? '#ea580c'
          : theme === 'midnight'
            ? '#38bdf8'
            : '#2563eb';
    return {
      dark,
      primary,
      primarySoft:
        theme === 'emerald-care'
          ? 'rgba(5, 150, 105, 0.25)'
          : theme === 'sunset-coral'
            ? 'rgba(234, 88, 12, 0.24)'
            : theme === 'midnight'
              ? 'rgba(56, 189, 248, 0.28)'
              : 'rgba(37, 99, 235, 0.24)',
      primaryFade:
        theme === 'emerald-care'
          ? 'rgba(5, 150, 105, 0.02)'
          : theme === 'sunset-coral'
            ? 'rgba(234, 88, 12, 0.02)'
            : theme === 'midnight'
              ? 'rgba(56, 189, 248, 0.02)'
              : 'rgba(37, 99, 235, 0.02)',
      axisLabel: dark ? '#94a3b8' : '#64748b',
      axisMuted: dark ? '#64748b' : '#94a3b8',
      axisLine: dark ? '#334155' : '#e2e8f0',
      splitLine: dark ? '#1e293b' : '#f1f5f9',
      surface: dark ? '#0f172a' : '#ffffff',
      tooltipBg: dark ? 'rgba(30, 41, 59, 0.96)' : 'rgba(15, 23, 42, 0.92)',
      palette: dark
        ? ['#38bdf8', '#2dd4bf', '#fbbf24', '#f87171', '#a78bfa', '#22d3ee', '#a3e635']
        : ['#2563eb', '#0d9488', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#84cc16'],
    };
  }, [theme]);
}

function EmptyChart({ title }: { title: string }) {
  return (
    <EmptyState
      compact
      icon={<BarChart3 className="w-5 h-5" />}
      title={title}
      description="No records in this period yet."
      className="h-[240px]"
    />
  );
}

export function RevenueSessionsChart({ charts }: { charts: DashboardCharts | null }) {
  const c = useChartColors();
  const option = useMemo(() => {
    const series = charts?.series || [];
    return {
      color: [c.primary, '#0d9488'],
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'cross', crossStyle: { color: c.axisMuted } },
        backgroundColor: c.tooltipBg,
        borderWidth: 0,
        textStyle: { color: '#f8fafc', fontSize: 12 },
      },
      legend: {
        data: ['Revenue', 'Sessions'],
        top: 0,
        right: 0,
        icon: 'roundRect',
        itemWidth: 12,
        itemHeight: 8,
        textStyle: { color: c.axisLabel, fontSize: 12 },
      },
      grid: { left: 48, right: 44, top: 36, bottom: 28 },
      xAxis: {
        type: 'category',
        data: series.map((row) => row.label),
        axisLine: { lineStyle: { color: c.axisLine } },
        axisTick: { show: false },
        axisLabel: { color: c.axisLabel, fontSize: 11 },
      },
      yAxis: [
        {
          type: 'value',
          name: '₹',
          nameTextStyle: { color: c.axisMuted, fontSize: 11, padding: [0, 0, 0, 8] },
          splitLine: { lineStyle: { color: c.splitLine, type: 'dashed' } },
          axisLabel: {
            color: c.axisMuted,
            fontSize: 11,
            formatter: (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)}k` : String(v)),
          },
        },
        {
          type: 'value',
          name: 'Sessions',
          nameTextStyle: { color: c.axisMuted, fontSize: 11 },
          splitLine: { show: false },
          axisLabel: { color: c.axisMuted, fontSize: 11 },
          minInterval: 1,
        },
      ],
      series: [
        {
          name: 'Revenue',
          type: 'line',
          smooth: true,
          symbol: 'circle',
          symbolSize: 7,
          lineStyle: { width: 2.5, color: c.primary },
          itemStyle: { color: c.primary },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0, y: 0, x2: 0, y2: 1,
              colorStops: [
                { offset: 0, color: c.primarySoft },
                { offset: 1, color: c.primaryFade },
              ],
            },
          },
          data: series.map((row) => row.revenue),
        },
        {
          name: 'Sessions',
          type: 'bar',
          yAxisIndex: 1,
          barMaxWidth: 18,
          itemStyle: {
            borderRadius: [6, 6, 0, 0],
            color: {
              type: 'linear',
              x: 0, y: 0, x2: 0, y2: 1,
              colorStops: [
                { offset: 0, color: '#2dd4bf' },
                { offset: 1, color: '#0d9488' },
              ],
            },
          },
          data: series.map((row) => row.sessions),
        },
      ],
    };
  }, [charts, c]);

  if (!charts?.series?.length) return <EmptyChart title="Activity trend" />;
  return <ReactECharts option={option} style={{ height: 260 }} opts={{ renderer: 'svg' }} />;
}

export function OpCasesChart({ charts }: { charts: DashboardCharts | null }) {
  const c = useChartColors();
  const option = useMemo(() => {
    const series = charts?.series || [];
    return {
      color: ['#0284c7'],
      tooltip: {
        trigger: 'axis',
        backgroundColor: c.tooltipBg,
        borderWidth: 0,
        textStyle: { color: '#f8fafc', fontSize: 12 },
      },
      grid: { left: 36, right: 12, top: 16, bottom: 28 },
      xAxis: {
        type: 'category',
        data: series.map((row) => row.label),
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: c.axisLabel, fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        minInterval: 1,
        splitLine: { lineStyle: { color: c.splitLine, type: 'dashed' } },
        axisLabel: { color: c.axisMuted, fontSize: 11 },
      },
      series: [
        {
          type: 'bar',
          barMaxWidth: 22,
          data: series.map((row) => row.opCases),
          itemStyle: {
            borderRadius: [8, 8, 4, 4],
            color: {
              type: 'linear',
              x: 0, y: 0, x2: 0, y2: 1,
              colorStops: [
                { offset: 0, color: '#38bdf8' },
                { offset: 1, color: '#0284c7' },
              ],
            },
          },
        },
      ],
    };
  }, [charts, c]);

  if (!charts?.series?.length) return <EmptyChart title="OP registrations" />;
  return <ReactECharts option={option} style={{ height: 220 }} opts={{ renderer: 'svg' }} />;
}

export function AttendanceDonut({ charts }: { charts: DashboardCharts | null }) {
  const c = useChartColors();
  const option = useMemo(() => {
    const rows = charts?.attendanceBreakdown || [];
    return {
      color: c.palette,
      tooltip: {
        trigger: 'item',
        backgroundColor: c.tooltipBg,
        borderWidth: 0,
        textStyle: { color: '#f8fafc', fontSize: 12 },
      },
      legend: {
        bottom: 0,
        icon: 'circle',
        itemWidth: 8,
        itemHeight: 8,
        textStyle: { color: c.axisLabel, fontSize: 11 },
      },
      series: [
        {
          type: 'pie',
          radius: ['54%', '76%'],
          center: ['50%', '44%'],
          avoidLabelOverlap: true,
          itemStyle: { borderRadius: 6, borderColor: c.surface, borderWidth: 3 },
          label: { show: false },
          data: rows.map((row) => ({
            name: ATTENDANCE_LABEL[row.status] || row.status,
            value: row.count,
          })),
        },
      ],
    };
  }, [charts, c]);

  const total = (charts?.attendanceBreakdown || []).reduce((s, row) => s + row.count, 0);
  if (!total) return <EmptyChart title="Attendance mix" />;
  return <ReactECharts option={option} style={{ height: 240 }} opts={{ renderer: 'svg' }} />;
}

export function RevenueMixChart({ charts }: { charts: DashboardCharts | null }) {
  const c = useChartColors();
  const option = useMemo(() => {
    const rows = [...(charts?.revenueByType || [])].sort((a, b) => b.amount - a.amount);
    return {
      color: ['#6366f1'],
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: c.tooltipBg,
        borderWidth: 0,
        textStyle: { color: '#f8fafc', fontSize: 12 },
        formatter: (params: Array<{ name: string; value: number }>) => {
          const row = params[0];
          return `${row?.name}<br/>₹${Number(row?.value || 0).toLocaleString('en-IN')}`;
        },
      },
      grid: { left: 88, right: 24, top: 8, bottom: 8 },
      xAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: c.splitLine, type: 'dashed' } },
        axisLabel: {
          color: c.axisMuted,
          fontSize: 11,
          formatter: (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : String(v)),
        },
      },
      yAxis: {
        type: 'category',
        data: rows.map((row) => TYPE_LABEL[row.type] || row.type),
        axisTick: { show: false },
        axisLine: { show: false },
        axisLabel: { color: c.axisLabel, fontSize: 12 },
      },
      series: [
        {
          type: 'bar',
          barMaxWidth: 16,
          data: rows.map((row) => row.amount),
          itemStyle: {
            borderRadius: [0, 8, 8, 0],
            color: {
              type: 'linear',
              x: 0, y: 0, x2: 1, y2: 0,
              colorStops: [
                { offset: 0, color: c.dark ? '#38bdf8' : '#818cf8' },
                { offset: 1, color: c.dark ? '#0284c7' : '#4f46e5' },
              ],
            },
          },
        },
      ],
    };
  }, [charts, c]);

  if (!(charts?.revenueByType || []).length) return <EmptyChart title="Revenue mix" />;
  return <ReactECharts option={option} style={{ height: 220 }} opts={{ renderer: 'svg' }} />;
}
