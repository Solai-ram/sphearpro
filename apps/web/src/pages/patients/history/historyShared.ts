import type { TherapyNote, TherapyProgress, TherapySession } from '../../../types/therapy';
import { formatCurrency } from '../../../lib/format';

export interface PatientHeader {
  id: string;
  patientNumber: string;
  name: string;
  dateOfBirth?: string;
  gender?: string;
  phone?: string;
  email?: string;
  address?: Record<string, string | undefined>;
  createdAt?: string;
}

export interface SoapEntry {
  note: TherapyNote;
  caseId: string;
  caseTitle: string;
  session: TherapySession;
}

export interface ProgressEntry extends TherapyProgress {
  caseId: string;
  caseTitle: string;
}

export const SOAP_FIELDS: Array<{ key: keyof TherapyNote; label: string }> = [
  { key: 'subjective', label: 'Subjective' },
  { key: 'objective', label: 'Objective' },
  { key: 'activities', label: 'Activities' },
  { key: 'observations', label: 'Observations' },
  { key: 'progress', label: 'Progress' },
  { key: 'challenges', label: 'Challenges' },
  { key: 'nextPlan', label: 'Next plan' },
];

export const INVOICE_BADGE: Record<string, string> = {
  PENDING: 'badge-warning',
  PARTIALLY_PAID: 'badge-info',
  PAID: 'badge-success',
  REFUNDED: 'badge-gray',
  CANCELLED: 'badge-danger',
};

export const SESSION_BADGE: Record<string, string> = {
  SCHEDULED: 'badge-info',
  COMPLETED: 'badge-success',
  CANCELLED: 'badge-danger',
  RESCHEDULED: 'badge-warning',
  NO_SHOW: 'badge-gray',
};

export const CASE_BADGE: Record<string, string> = {
  ACTIVE: 'badge-success',
  COMPLETED: 'badge-info',
  DISCONTINUED: 'badge-gray',
};

export const ATTENDED_STATUSES = new Set(['PRESENT', 'LATE']);

export const money = formatCurrency;

export function friendlyLabel(value: string) {
  return value
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function doctorLabel(name?: string) {
  if (!name) return 'Unassigned';
  return name.startsWith('Dr') ? name : `Dr. ${name}`;
}

export function authorRole(staffType?: string) {
  if (!staffType) return '';
  return friendlyLabel(staffType);
}

export function toFriendlyError(err: unknown, fallback: string) {
  const message = err instanceof Error ? err.message : fallback;
  if (/forbidden|permission|403/i.test(message)) {
    return 'You do not have permission to view this section.';
  }
  return message;
}
