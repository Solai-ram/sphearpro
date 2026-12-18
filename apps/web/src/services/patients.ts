import { fetchApi } from '../lib/api';

export type PatientPayload = {
  name: string;
  dateOfBirth?: string;
  gender?: string;
  phone?: string;
  alternatePhone?: string;
  email?: string;
  address?: Record<string, string | undefined>;
  emergencyContact?: Record<string, string | undefined>;
};

export type PatientTimelineEvent = {
  id: string;
  eventType: string;
  referenceId?: string;
  title: string;
  description?: string;
  occurredAt: string;
  metadata?: Record<string, unknown>;
};

export type PatientSearchHit = {
  id: string;
  name: string;
  patientNumber: string;
  phone?: string;
  alternatePhone?: string;
  email?: string;
  gender?: string;
  dateOfBirth?: string;
  address?: Record<string, any>;
  emergencyContact?: Record<string, any>;
  createdAt?: string;
  opCases?: {
    id: string;
    createdAt: string;
    chiefComplaint?: string | null;
    status?: string;
    provider?: { id: string; name: string; department?: string; specialization?: string };
  }[];
  appointments?: {
    id: string;
    appointmentAt?: string;
    startTime?: string;
    provider?: { id: string; name: string; department?: string; specialization?: string };
  }[];
  invoices?: { id: string; invoiceNumber?: string; issueDate: string; grandTotal?: number; status?: string }[];
};

export type AdvancedSearchFilters = {
  opRegistered?: boolean;
  visitDate?: string;
  name?: string;
  regNo?: string;
  phone?: string;
  gender?: string;
  dateFrom?: string;
  dateTo?: string;
  matchMode?: 'startsWith' | 'contains';
  doctorId?: string;
  address?: string;
  relationName?: string;
  visitType?: 'OP' | 'THERAPY' | 'ALL';
};

export const patientsApi = {
  create(data: PatientPayload) {
    return fetchApi<{ id: string } & PatientPayload>('/patients', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getById<T = Record<string, unknown>>(id: string) {
    return fetchApi<T>(`/patients/${id}`);
  },

  getByNumber<T = Record<string, unknown>>(patientNumber: string) {
    return fetchApi<T>(`/patients/number/${encodeURIComponent(patientNumber)}`);
  },

  getStats(id: string) {
    return fetchApi<{ appointments: number; opCases: number; therapyCases: number; invoices: number; documents?: number; totalPaid: number }>(`/patients/${id}/stats`);
  },

  getTimeline(
    id: string,
    options?: { page?: number; limit?: number; eventType?: string; startDate?: string; endDate?: string },
  ) {
    const params = new URLSearchParams();
    if (options?.page) params.set('page', String(options.page));
    if (options?.limit) params.set('limit', String(options.limit));
    if (options?.eventType) params.set('eventType', options.eventType);
    if (options?.startDate) params.set('startDate', options.startDate);
    if (options?.endDate) params.set('endDate', options.endDate);
    const q = params.toString();
    return fetchApi<{ data: PatientTimelineEvent[]; meta: { page: number; limit: number; total: number; totalPages: number } }>(
      `/patients/${id}/timeline${q ? `?${q}` : ''}`,
    );
  },

  update(id: string, data: PatientPayload) {
    return fetchApi(`/patients/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  search(q = '', limit = 50, options?: AdvancedSearchFilters) {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    params.set('limit', String(limit));
    if (options) {
      if (options.opRegistered) params.set('opRegistered', 'true');
      if (options.visitDate) params.set('visitDate', options.visitDate);
      if (options.name) params.set('name', options.name);
      if (options.regNo) params.set('regNo', options.regNo);
      if (options.phone) params.set('phone', options.phone);
      if (options.gender) params.set('gender', options.gender);
      if (options.dateFrom) params.set('dateFrom', options.dateFrom);
      if (options.dateTo) params.set('dateTo', options.dateTo);
      if (options.matchMode) params.set('matchMode', options.matchMode);
      if (options.doctorId) params.set('doctorId', options.doctorId);
      if (options.address) params.set('address', options.address);
      if (options.relationName) params.set('relationName', options.relationName);
      if (options.visitType) params.set('visitType', options.visitType);
    }
    return fetchApi<PatientSearchHit[] | { data: PatientSearchHit[] }>(
      `/patients/search?${params.toString()}`,
    ).then((res) => (Array.isArray(res) ? res : res.data || []));
  },
};
