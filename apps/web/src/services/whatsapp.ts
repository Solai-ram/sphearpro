import { fetchApi } from '../lib/api';

export interface WhatsappStatusResponse {
  configured: boolean;
  sessionId: string | null;
  status: string;
  phoneNumber: string | null;
  autoSendBills: boolean;
  autoSendReports: boolean;
  mocked?: boolean;
}

export interface WhatsappMonitorMessage {
  id: string;
  to: string;
  type: string;
  status: string;
  content: string;
  mediaFilename?: string | null;
  failureReason?: string | null;
  createdAt: string;
  sentAt?: string | null;
  deliveredAt?: string | null;
  readAt?: string | null;
  failedAt?: string | null;
  patientId?: string | null;
  invoiceId?: string | null;
  patient?: { id: string; name: string; patientNumber?: string; phone?: string | null } | null;
  invoice?: { id: string; invoiceNumber: string; grandTotal?: number | string; status?: string } | null;
}

export interface WhatsappMonitorResponse {
  data: WhatsappMonitorMessage[];
  meta: { page: number; limit: number; total: number; totalPages: number };
  summary: { total: number; queued: number; sent: number; delivered: number; read: number; failed: number };
}

export const whatsappApi = {
  getMonitor(filters?: { page?: number; limit?: number; status?: string; search?: string; startDate?: string; endDate?: string }) {
    const params = new URLSearchParams();
    if (filters?.page) params.append('page', String(filters.page));
    if (filters?.limit) params.append('limit', String(filters.limit));
    if (filters?.status) params.append('status', filters.status);
    if (filters?.search) params.append('search', filters.search);
    if (filters?.startDate) params.append('startDate', filters.startDate);
    if (filters?.endDate) params.append('endDate', filters.endDate);
    return fetchApi<WhatsappMonitorResponse>(`/whatsapp/monitor?${params.toString()}`);
  },
  getStatus() {
    return fetchApi<WhatsappStatusResponse>('/whatsapp/status');
  },
  connect() {
    return fetchApi<{ sessionId: string; status: string; phoneNumber?: string | null; mocked?: boolean }>(
      '/whatsapp/connect',
      { method: 'POST' },
    );
  },
  getQr() {
    return fetchApi<{ qrCode: string | null; status: string; mocked?: boolean }>('/whatsapp/qr');
  },
  updateAutomation(body: { whatsappAutoSendBills?: boolean; whatsappAutoSendReports?: boolean }) {
    return fetchApi<{ whatsappAutoSendBills: boolean; whatsappAutoSendReports: boolean }>(
      '/whatsapp/automation',
      { method: 'PATCH', body: JSON.stringify(body) },
    );
  },
  disconnect() {
    return fetchApi<{ status: string }>('/whatsapp/disconnect', { method: 'POST' });
  },
  sendTest(to: string, testType: 'TEXT' | 'SAMPLE_BILL' = 'TEXT', text?: string) {
    return fetchApi<{ id: string; status: string }>('/whatsapp/test', {
      method: 'POST',
      body: JSON.stringify({ to, testType, text }),
    });
  },
  sendInvoiceBill(invoiceId: string) {
    return fetchApi<{ id: string; status: string }>(`/billing/invoices/${invoiceId}/send-whatsapp`, {
      method: 'POST',
    });
  },
};

