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

export const whatsappApi = {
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
  sendTest(to: string, testType: 'TEXT' | 'SAMPLE_BILL' | 'SAMPLE_REPORT' = 'TEXT', text?: string) {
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
  sendDocumentReport(documentId: string) {
    return fetchApi<{ id: string; status: string }>(`/documents/${documentId}/send-whatsapp`, {
      method: 'POST',
    });
  },
};

