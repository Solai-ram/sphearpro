import { fetchApi, getAccessToken } from '../lib/api';

export interface DashboardMetrics {
  totalPatients: number;
  newPatients?: number;
  waitingQueue: number;
  todayOpCases: number;
  activeTherapyCases: number;
  todayTherapySessions: number;
  todayPresent: number;
  todayRevenue: number;
  pendingInvoices: number;
  outstanding: number;
  lowStockCount: number;
  lowStockItems?: Array<{
    id: string;
    name: string;
    sku?: string | null;
    unit?: string | null;
    stock: number;
    lowStockThreshold: number;
  }>;
  whatsappFailed: number;
  whatsappQueued: number;
  aiRequestsToday: number;
  aiTokensToday: number;
  totalDiscount: number;
  range?: { period: string; startDate: string; endDate: string };
}

export type DashboardChartPoint = {
  date: string;
  label: string;
  revenue: number;
  sessions: number;
  opCases: number;
};

export type DashboardCharts = {
  range: { period: string; startDate: string; endDate: string };
  series: DashboardChartPoint[];
  attendanceBreakdown: Array<{ status: string; count: number }>;
  revenueByType: Array<{ type: string; amount: number }>;
  totals: { revenue: number; sessions: number; opCases: number };
};

export type DashboardLayoutItem = {
  widgetId: string;
  key: string;
  title: string;
  category?: string;
  isVisible: boolean;
  positionX: number;
  positionY: number;
};

function rangeQuery(range?: { period: string; startDate?: string; endDate?: string }) {
  const params = new URLSearchParams();
  if (range?.period) params.set('period', range.period);
  if (range?.period === 'custom' && range.startDate) params.set('startDate', range.startDate);
  if (range?.period === 'custom' && range.endDate) params.set('endDate', range.endDate);
  const q = params.toString();
  return q ? `?${q}` : '';
}

export const dashboardApi = {
  getStats(range?: { period: string; startDate?: string; endDate?: string }): Promise<DashboardMetrics> {
    return fetchApi(`/dashboard/stats${rangeQuery(range)}`);
  },
  getToday(range?: { period: string; startDate?: string; endDate?: string }) {
    return fetchApi<{
      sessions: Array<{
        id: string;
        scheduledAt: string;
        status: string;
        therapyCase?: { title: string; patient?: { name: string } };
      }>;
    }>(`/dashboard/today${rangeQuery(range)}`);
  },
  getCharts(range?: { period: string; startDate?: string; endDate?: string }): Promise<DashboardCharts> {
    return fetchApi(`/dashboard/charts${rangeQuery(range)}`);
  },
  getLayout() {
    return fetchApi<DashboardLayoutItem[]>('/dashboard/layout');
  },
  saveLayout(widgets: Array<{ widgetId: string; positionX: number; positionY: number; isVisible: boolean }>) {
    return fetchApi('/dashboard/layout', { method: 'PATCH', body: JSON.stringify({ widgets }) });
  },
  getDoctors() {
    return fetchApi<
      Array<{
        id: string;
        name: string;
        staffType: string;
        qualification?: string | null;
        specialization?: string | null;
        registrationNumber?: string | null;
      }>
    >('/dashboard/doctors');
  },
  getDoctorPerformance(params: {
    doctorId?: string;
    period?: string;
    startDate?: string;
    endDate?: string;
  }) {
    const qs = new URLSearchParams();
    if (params.doctorId) qs.set('doctorId', params.doctorId);
    if (params.period) qs.set('period', params.period);
    if (params.period === 'custom' && params.startDate) qs.set('startDate', params.startDate);
    if (params.period === 'custom' && params.endDate) qs.set('endDate', params.endDate);
    const q = qs.toString();
    return fetchApi<DoctorPerformanceResponse>(`/dashboard/doctor-performance${q ? `?${q}` : ''}`);
  },
  getTherapyPatients(params?: {
    search?: string;
    status?: string;
    therapistId?: string;
    attentionFilter?: string;
  }) {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.status) qs.set('status', params.status);
    if (params?.therapistId) qs.set('therapistId', params.therapistId);
    if (params?.attentionFilter) qs.set('attentionFilter', params.attentionFilter);
    const q = qs.toString();
    return fetchApi<TherapyPatientDashboardResponse>(`/dashboard/therapy-patients${q ? `?${q}` : ''}`);
  },
};

export interface TherapyPatientDashboardResponse {
  kpis: {
    activeCasesCount: number;
    sessionsThisWeekCount: number;
    pendingSoapNotesCount: number;
    expiringPackagesCount: number;
    overallAttendancePercent: number;
  };
  charts: {
    goalStatusMix: Array<{ name: string; value: number }>;
    byTherapyType: Array<{ name: string; value: number }>;
  };
  patients: Array<{
    caseId: string;
    title: string;
    status: string;
    therapyType: string;
    clinician?: { id: string; name: string; staffType?: string } | null;
    patient: {
      id: string;
      name: string;
      patientNumber: string;
      phone?: string | null;
      age?: string | null;
      gender?: string | null;
    };
    packageSummary: {
      name?: string;
      usedSessions: number;
      totalSessions: number;
      remainingSessions: number;
      expiryDate?: string | null;
      isExpiringSoon: boolean;
    } | null;
    attendance: {
      attended: number;
      totalFinished: number;
      attendancePercent: number;
    };
    goalsSummary: {
      totalStgs: number;
      achievedStgs: number;
    };
    nextSession?: { id: string; scheduledAt: string } | null;
    lastCompletedSession?: { id: string; scheduledAt: string; noteStatus: string } | null;
    pendingSoapCount: number;
  }>;
}

export interface DoctorPerformanceResponse {
  scope: 'ALL_DOCTORS' | 'SINGLE_DOCTOR';
  doctor: {
    id: string;
    name: string;
    staffType: string;
    qualification?: string | null;
    specialization?: string | null;
    registrationNumber?: string | null;
  } | null;
  range: { period: string; from: string; to: string };
  kpis: {
    uniquePatientsSeen: number;
    newPatientsCount: number;
    repeatPatientsCount: number;
    activeTherapyCasesCount: number;
    opConsultationsCount: number;
    appointmentsCount: number;
    therapySessions: {
      total: number;
      completed: number;
      scheduled: number;
      cancelled: number;
      noShow: number;
      completionRatePercent: number;
    };
    pendingSoapNotesCount: number;
    signedSoapNotesCount: number;
    avgActualDurationMinutes: number | null;
  };
  goalOutcomes: {
    achieved: number;
    progressing: number;
    plateau: number;
    regressed: number;
  };
  charts: {
    dailyTrend: Array<{
      date: string;
      opConsultations: number;
      therapyCompleted: number;
      therapyTotal: number;
    }>;
    sessionStatusMix: Array<{ name: string; value: number }>;
  };
  todayQueue: Array<{
    sessionId: string;
    scheduledAt: string;
    status: string;
    patientName?: string;
    patientNumber?: string;
    caseTitle?: string;
    doctorName?: string;
    noteStatus?: string | null;
  }>;
  pendingSoapSessions: Array<{
    sessionId: string;
    scheduledAt: string;
    patientName?: string;
    patientNumber?: string;
    caseTitle?: string;
    doctorName?: string;
    noteStatus?: string;
  }>;
  doctorComparison: Array<{
    doctorId: string;
    name: string;
    staffType: string;
    qualification?: string | null;
    specialization?: string | null;
    uniquePatients: number;
    opConsultations: number;
    sessionsTotal: number;
    sessionsCompleted: number;
    completionRatePercent: number;
    signedSoapCount: number;
    pendingSoapCount: number;
  }>;
}

export const reportsApi = {
  clinical(startDate?: string, endDate?: string) {
    const q = new URLSearchParams();
    if (startDate) q.set('startDate', startDate);
    if (endDate) q.set('endDate', endDate);
    return fetchApi<any>(`/reports/clinical?${q.toString()}`);
  },
  therapy(startDate?: string, endDate?: string) {
    const q = new URLSearchParams();
    if (startDate) q.set('startDate', startDate);
    if (endDate) q.set('endDate', endDate);
    return fetchApi<any>(`/reports/therapy?${q.toString()}`);
  },
  financial(startDate?: string, endDate?: string) {
    const q = new URLSearchParams();
    if (startDate) q.set('startDate', startDate);
    if (endDate) q.set('endDate', endDate);
    return fetchApi<any>(`/reports/financial?${q.toString()}`);
  },
  inventory() {
    return fetchApi<any>('/reports/inventory');
  },
  ai(startDate?: string, endDate?: string) {
    const q = new URLSearchParams();
    if (startDate) q.set('startDate', startDate);
    if (endDate) q.set('endDate', endDate);
    return fetchApi<any>(`/reports/ai?${q.toString()}`);
  },
  async exportCsv(type: string, startDate?: string, endDate?: string) {
    const token = getAccessToken();
    const q = new URLSearchParams();
    if (startDate) q.set('startDate', startDate);
    if (endDate) q.set('endDate', endDate);
    const response = await fetch(`/api/reports/export/${type}?${q.toString()}`, {
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    if (!response.ok) throw new Error('Export failed');
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${type}-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  },
};
