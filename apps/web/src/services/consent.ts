import { fetchApi } from '../lib/api';

export interface ConsentNoticeVersion {
  id: string;
  version: string;
  language: 'en' | 'ta';
  title: string;
  noticeBody: string;
  statementText: string;
  lawfulBasesSummary?: string | null;
  grievanceOfficerName?: string | null;
  grievanceOfficerEmail?: string | null;
  grievanceOfficerPhone?: string | null;
  isActive: boolean;
  publishedAt: string;
}

export interface PatientConsentRecord {
  id: string;
  purposeCode: 'HEALTHCARE_PROCESSING' | 'MARKETING_PROMOTIONAL';
  lawfulBasis: 'CONSENT' | 'LEGITIMATE_USE_MEDICAL' | 'LEGAL_OBLIGATION';
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'WITHDRAWN';
  languageSelected: string;
  affirmativeChecked: boolean;
  consentStatementText: string;
  otpVerifiedAt?: string | null;
  captureMethod: string;
  guardianName?: string | null;
  guardianRelation?: string | null;
  guardianMobile?: string | null;
  withdrawnAt?: string | null;
  withdrawalReason?: string | null;
  createdAt: string;
  noticeVersion?: {
    version: string;
    language: string;
    title: string;
    grievanceOfficerName?: string | null;
    grievanceOfficerEmail?: string | null;
    grievanceOfficerPhone?: string | null;
  };
}

export const consentApi = {
  sendOtp: (payload: {
    mobileNumber: string;
    patientId?: string;
    patientName?: string;
    ageYears?: number;
    isMinor?: boolean;
    guardianName?: string;
    guardianRelation?: string;
    guardianMobile?: string;
    originUrl?: string;
  }) =>
    fetchApi<{
      sessionId: string;
      token: string;
      consentUrl: string;
      noticeUrl: string;
      mobileMasked: string;
      expiresAt: string;
      deliveryStatus: string;
      devOtpPreview?: string;
    }>('/consent/otp/send', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getOtpStatus: (token: string) =>
    fetchApi<{
      id: string;
      token: string;
      verified: boolean;
      expired: boolean;
      verifiedAt?: string | null;
      mobileMasked: string;
    }>(`/consent/otp/status/${encodeURIComponent(token)}`),

  getPatientConsents: (patientId: string) =>
    fetchApi<{
      patient: { id: string; name: string; patientNumber: string; phone?: string | null };
      consents: PatientConsentRecord[];
    }>(`/consent/patients/${patientId}`),

  withdrawPatientConsent: (
    patientId: string,
    payload: { purposeCode: 'HEALTHCARE_PROCESSING' | 'MARKETING_PROMOTIONAL'; reason: string },
  ) =>
    fetchApi(`/consent/patients/${patientId}/withdraw`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getNotices: () => fetchApi<ConsentNoticeVersion[]>('/consent/notices'),

  publishNotice: (payload: {
    language: 'en' | 'ta';
    version: string;
    title: string;
    noticeBody: string;
    statementText: string;
    lawfulBasesSummary?: string;
    grievanceOfficerName?: string;
    grievanceOfficerEmail?: string;
    grievanceOfficerPhone?: string;
  }) =>
    fetchApi<ConsentNoticeVersion>('/consent/notices', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
