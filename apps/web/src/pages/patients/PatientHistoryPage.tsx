import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Clock,
  CreditCard,
  Download,
  ExternalLink,
  FileText,
  History,
  Loader2,
  Package,
  Pill,
  Printer,
  RefreshCw,
  ShoppingCart,
  Stethoscope,
} from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { canAccessPath } from '../../auth/rbac';
import { ageFromDob, formatAddress } from '../../lib/age';
import { formatCurrency, formatDate, formatDateTime } from '../../lib/format';
import { patientsApi, type PatientTimelineEvent } from '../../services/patients';
import { clinicalApi } from '../../services/clinical';
import { therapyApi } from '../../services/therapy';
import { billingApi } from '../../services/billing';
import { inventoryApi } from '../../services/inventory';
import { documentsApi, type PatientDocument } from '../../services/documents';
import type { OpCase } from '../../types/clinical';
import type { TherapyCase, TherapyNote, TherapyProgress, TherapySession } from '../../types/therapy';
import type { Invoice } from '../../types/billing';
import type { ProductSale } from '../../types/inventory';

type TabKey = 'visits' | 'therapy' | 'progress' | 'soap' | 'bills' | 'purchases' | 'documents' | 'timeline';

const TAB_KEYS: TabKey[] = [
  'visits',
  'therapy',
  'progress',
  'soap',
  'bills',
  'purchases',
  'documents',
  'timeline',
];

const PAGE_SIZE = 50;

const TIMELINE_TYPES: Array<{ value: string; label: string }> = [
  { value: 'APPOINTMENT', label: 'Appointment' },
  { value: 'OP_VISIT', label: 'OP visit' },
  { value: 'THERAPY_SESSION', label: 'Therapy session' },
  { value: 'ATTENDANCE', label: 'Attendance' },
  { value: 'THERAPY_NOTE', label: 'Therapy note' },
  { value: 'PRESCRIPTION', label: 'Prescription' },
  { value: 'DOCUMENT', label: 'Document' },
  { value: 'INVOICE', label: 'Invoice' },
  { value: 'PAYMENT', label: 'Payment' },
  { value: 'OTHER', label: 'Other' },
];

interface PatientHeader {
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

interface SoapEntry {
  note: TherapyNote;
  caseId: string;
  caseTitle: string;
  session: TherapySession;
}

interface ProgressEntry extends TherapyProgress {
  caseId: string;
  caseTitle: string;
}

const SOAP_FIELDS: Array<{ key: keyof TherapyNote; label: string }> = [
  { key: 'subjective', label: 'Subjective' },
  { key: 'objective', label: 'Objective' },
  { key: 'activities', label: 'Activities' },
  { key: 'observations', label: 'Observations' },
  { key: 'progress', label: 'Progress' },
  { key: 'challenges', label: 'Challenges' },
  { key: 'nextPlan', label: 'Next plan' },
];

const INVOICE_BADGE: Record<string, string> = {
  PENDING: 'badge-warning',
  PARTIALLY_PAID: 'badge-info',
  PAID: 'badge-success',
  REFUNDED: 'badge-gray',
  CANCELLED: 'badge-danger',
};

const SESSION_BADGE: Record<string, string> = {
  SCHEDULED: 'badge-info',
  COMPLETED: 'badge-success',
  CANCELLED: 'badge-danger',
  RESCHEDULED: 'badge-warning',
  NO_SHOW: 'badge-gray',
};

const CASE_BADGE: Record<string, string> = {
  ACTIVE: 'badge-success',
  COMPLETED: 'badge-info',
  DISCONTINUED: 'badge-gray',
};

const ATTENDED_STATUSES = new Set(['PRESENT', 'LATE']);

const money = formatCurrency;

function appendUnique<T extends { id: string }>(prev: T[], next: T[]): T[] {
  const seen = new Set(prev.map((item) => item.id));
  return [...prev, ...next.filter((item) => !seen.has(item.id))];
}

function toFriendlyError(err: unknown, fallback: string) {
  const message = err instanceof Error ? err.message : fallback;
  if (/forbidden|permission|not allowed|\b403\b/i.test(message)) {
    return 'You do not have permission to view this section.';
  }
  return message || fallback;
}

function friendlyLabel(value: string) {
  return value
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/^\w/, (ch) => ch.toUpperCase());
}

function doctorLabel(name?: string) {
  if (!name) return 'Doctor';
  return `Dr. ${name.replace(/^Dr\.?\s*/i, '')}`;
}

function authorRole(staffType?: string) {
  if (staffType === 'DOCTOR') return 'Doctor';
  if (!staffType) return 'Staff';
  return friendlyLabel(staffType);
}

function SectionError({ message }: { message: string }) {
  return (
    <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
      <AlertCircle className="w-4 h-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

function EmptyState({ icon: Icon, title, hint }: { icon: typeof History; title: string; hint?: string }) {
  return (
    <div className="card p-10 text-center">
      <Icon className="w-10 h-10 text-gray-300 mx-auto mb-3" />
      <p className="text-sm font-medium text-gray-700">{title}</p>
      {hint && <p className="text-xs text-gray-500 mt-1">{hint}</p>}
    </div>
  );
}

function LoadMore({
  loaded,
  total,
  label,
  loading,
  onClick,
}: {
  loaded: number;
  total: number;
  label: string;
  loading: boolean;
  onClick: () => void;
}) {
  if (total <= loaded) {
    return (
      <p className="text-xs text-gray-500 text-center">
        Showing all {loaded} {label}.
      </p>
    );
  }
  return (
    <div className="flex flex-col items-center gap-1.5 py-1">
      <button
        type="button"
        onClick={onClick}
        disabled={loading}
        className="btn-secondary text-xs font-semibold py-1.5 px-3"
      >
        {loading && <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />}
        Load more {label}
      </button>
      <span className="text-xs text-gray-500">
        Showing {loaded} of {total}
      </span>
    </div>
  );
}

export function PatientHistoryPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [patient, setPatient] = useState<PatientHeader | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const [visits, setVisits] = useState<OpCase[]>([]);
  const [cases, setCases] = useState<TherapyCase[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [sales, setSales] = useState<ProductSale[]>([]);
  const [documents, setDocuments] = useState<PatientDocument[]>([]);
  const [timeline, setTimeline] = useState<PatientTimelineEvent[]>([]);

  const [visitsTotal, setVisitsTotal] = useState(0);
  const [casesTotal, setCasesTotal] = useState(0);
  const [invoicesTotal, setInvoicesTotal] = useState(0);
  const [salesTotal, setSalesTotal] = useState(0);
  const [documentsTotal, setDocumentsTotal] = useState(0);
  const [timelineTotal, setTimelineTotal] = useState(0);

  const [visitsPage, setVisitsPage] = useState(1);
  const [casesPage, setCasesPage] = useState(1);
  const [invoicesPage, setInvoicesPage] = useState(1);
  const [salesPage, setSalesPage] = useState(1);
  const [documentsPage, setDocumentsPage] = useState(1);
  const [timelinePage, setTimelinePage] = useState(1);

  const [sectionErrors, setSectionErrors] = useState<Partial<Record<TabKey, string>>>({});
  const [loadingMore, setLoadingMore] = useState<TabKey | null>(null);
  const [docError, setDocError] = useState<string | null>(null);
  const [billError, setBillError] = useState<string | null>(null);

  const [timelineError, setTimelineError] = useState<string | null>(null);
  const [timelineLoading, setTimelineLoading] = useState(true);
  const [timelineType, setTimelineType] = useState('');
  const [timelineFrom, setTimelineFrom] = useState('');
  const [timelineTo, setTimelineTo] = useState('');
  const [reloadNonce, setReloadNonce] = useState(0);

  const tabParam = searchParams.get('tab') as TabKey | null;
  const activeTab: TabKey = tabParam && TAB_KEYS.includes(tabParam) ? tabParam : 'visits';

  const selectTab = (key: TabKey) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', key);
    setSearchParams(next, { replace: true });
  };

  const canAccess = useCallback(
    (path: string) => (user ? canAccessPath(path, user.roles, user.staffType, user.permissions) : false),
    [user],
  );

  const mergeCaseDetails = useCallback(async (list: TherapyCase[]) => {
    if (list.length === 0) return { merged: [] as TherapyCase[], failed: 0 };
    const details = await Promise.allSettled(list.map((item) => therapyApi.getCase(item.id)));
    let failed = 0;
    const merged = list.map((item, index) => {
      const detail = details[index];
      if (detail.status === 'fulfilled') return { ...item, ...detail.value };
      failed += 1;
      return item;
    });
    return { merged, failed };
  }, []);

  const load = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    setPageError(null);
    setSectionErrors({});
    setDocError(null);
    setBillError(null);

    try {
      const p = await patientsApi.getById<PatientHeader>(id);
      setPatient(p);
    } catch (err) {
      setPageError(toFriendlyError(err, 'Failed to load patient'));
      setIsLoading(false);
      return;
    }

    setVisitsPage(1);
    setCasesPage(1);
    setInvoicesPage(1);
    setSalesPage(1);
    setDocumentsPage(1);

    const [visitsRes, casesRes, invoicesRes, salesRes, docsRes] = await Promise.allSettled([
      clinicalApi.getByPatient(id, { page: 1, limit: PAGE_SIZE }),
      therapyApi.getPatientCases(id, PAGE_SIZE, 1),
      billingApi.getInvoices({ patientId: id, page: 1, limit: PAGE_SIZE }),
      inventoryApi.getSales({ patientId: id, page: 1, limit: PAGE_SIZE }),
      documentsApi.listByPatient(id, { page: 1, limit: PAGE_SIZE }),
    ]);

    const errors: Partial<Record<TabKey, string>> = {};

    if (visitsRes.status === 'fulfilled') {
      setVisits(visitsRes.value.data || []);
      setVisitsTotal(visitsRes.value.meta?.total ?? (visitsRes.value.data || []).length);
    } else {
      setVisits([]);
      setVisitsTotal(0);
      errors.visits = toFriendlyError(visitsRes.reason, 'Failed to load OP visits');
    }

    if (invoicesRes.status === 'fulfilled') {
      setInvoices(invoicesRes.value.data || []);
      setInvoicesTotal(invoicesRes.value.meta?.total ?? (invoicesRes.value.data || []).length);
    } else {
      setInvoices([]);
      setInvoicesTotal(0);
      errors.bills = toFriendlyError(invoicesRes.reason, 'Failed to load bills');
    }

    if (salesRes.status === 'fulfilled') {
      const rows = salesRes.value.data || [];
      setSales(rows);
      setSalesTotal(salesRes.value.meta?.total ?? rows.length);
    } else {
      setSales([]);
      setSalesTotal(0);
      errors.purchases = toFriendlyError(salesRes.reason, 'Failed to load product purchases');
    }

    if (docsRes.status === 'fulfilled') {
      const rows = docsRes.value.data || [];
      setDocuments(rows);
      setDocumentsTotal(docsRes.value.meta?.total ?? rows.length);
    } else {
      setDocuments([]);
      setDocumentsTotal(0);
      errors.documents = toFriendlyError(docsRes.reason, 'Failed to load documents');
    }

    if (casesRes.status === 'fulfilled') {
      const list = casesRes.value.data || [];
      setCasesTotal(casesRes.value.meta?.total ?? list.length);
      const { merged, failed } = await mergeCaseDetails(list);
      setCases(merged);
      if (failed > 0) {
        const message = `Full details are not available for ${failed} of ${list.length} therapy case(s).`;
        errors.therapy = errors.therapy || message;
        errors.progress = errors.progress || message;
        errors.soap = errors.soap || message;
      }
    } else {
      const message = toFriendlyError(casesRes.reason, 'Failed to load therapy cases');
      setCases([]);
      setCasesTotal(0);
      errors.therapy = message;
      errors.progress = message;
      errors.soap = message;
    }

    setSectionErrors(errors);
    setIsLoading(false);
  }, [id, mergeCaseDetails]);

  useEffect(() => {
    load();
  }, [load]);

  // Timeline loads on its own so filters and search stay responsive.
  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    setTimelineLoading(true);
    patientsApi
      .getTimeline(id, {
        page: 1,
        limit: PAGE_SIZE,
        eventType: timelineType || undefined,
        startDate: timelineFrom || undefined,
        endDate: timelineTo || undefined,
      })
      .then((res) => {
        if (cancelled) return;
        const rows = Array.isArray(res) ? res : res.data || [];
        setTimeline(rows);
        setTimelinePage(1);
        setTimelineTotal(res.meta?.total ?? rows.length);
        setTimelineError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setTimeline([]);
        setTimelinePage(1);
        setTimelineTotal(0);
        setTimelineError(toFriendlyError(err, 'Failed to load activity timeline'));
      })
      .finally(() => {
        if (!cancelled) setTimelineLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id, timelineType, timelineFrom, timelineTo, reloadNonce]);

  const handleRefresh = () => {
    load();
    setReloadNonce((value) => value + 1);
  };

  const loadMoreVisits = async () => {
    if (!id || loadingMore) return;
    setLoadingMore('visits');
    try {
      const nextPage = visitsPage + 1;
      const res = await clinicalApi.getByPatient(id, { page: nextPage, limit: PAGE_SIZE });
      setVisits((prev) => appendUnique(prev, res.data || []));
      setVisitsPage(nextPage);
      setVisitsTotal(res.meta?.total ?? visits.length + (res.data || []).length);
    } catch (err) {
      setSectionErrors((prev) => ({ ...prev, visits: toFriendlyError(err, 'Failed to load more visits') }));
    } finally {
      setLoadingMore(null);
    }
  };

  const loadMoreCases = async () => {
    if (!id || loadingMore) return;
    setLoadingMore('therapy');
    try {
      const nextPage = casesPage + 1;
      const res = await therapyApi.getPatientCases(id, PAGE_SIZE, nextPage);
      const list = res.data || [];
      const { merged, failed } = await mergeCaseDetails(list);
      setCases((prev) => appendUnique(prev, merged));
      setCasesPage(nextPage);
      setCasesTotal(res.meta?.total ?? cases.length + list.length);
      if (failed > 0) {
        const message = `Full details are not available for ${failed} of ${list.length} therapy case(s).`;
        setSectionErrors((prev) => ({
          ...prev,
          therapy: prev.therapy || message,
          progress: prev.progress || message,
          soap: prev.soap || message,
        }));
      }
    } catch (err) {
      const message = toFriendlyError(err, 'Failed to load more therapy cases');
      setSectionErrors((prev) => ({
        ...prev,
        therapy: prev.therapy || message,
        progress: prev.progress || message,
        soap: prev.soap || message,
      }));
    } finally {
      setLoadingMore(null);
    }
  };

  const loadMoreInvoices = async () => {
    if (!id || loadingMore) return;
    setLoadingMore('bills');
    try {
      const nextPage = invoicesPage + 1;
      const res = await billingApi.getInvoices({ patientId: id, page: nextPage, limit: PAGE_SIZE });
      setInvoices((prev) => appendUnique(prev, res.data || []));
      setInvoicesPage(nextPage);
      setInvoicesTotal(res.meta?.total ?? invoices.length + (res.data || []).length);
    } catch (err) {
      setBillError(toFriendlyError(err, 'Failed to load more bills'));
    } finally {
      setLoadingMore(null);
    }
  };

  const loadMoreSales = async () => {
    if (!id || loadingMore) return;
    setLoadingMore('purchases');
    try {
      const nextPage = salesPage + 1;
      const res = await inventoryApi.getSales({ patientId: id, page: nextPage, limit: PAGE_SIZE });
      setSales((prev) => appendUnique(prev, res.data || []));
      setSalesPage(nextPage);
      setSalesTotal(res.meta?.total ?? sales.length + (res.data || []).length);
    } catch (err) {
      setSectionErrors((prev) => ({
        ...prev,
        purchases: toFriendlyError(err, 'Failed to load more purchases'),
      }));
    } finally {
      setLoadingMore(null);
    }
  };

  const loadMoreDocuments = async () => {
    if (!id || loadingMore) return;
    setLoadingMore('documents');
    try {
      const nextPage = documentsPage + 1;
      const res = await documentsApi.listByPatient(id, { page: nextPage, limit: PAGE_SIZE });
      const rows = res.data || [];
      setDocuments((prev) => appendUnique(prev, rows));
      setDocumentsPage(nextPage);
      setDocumentsTotal(res.meta?.total ?? documents.length + rows.length);
    } catch (err) {
      setDocError(toFriendlyError(err, 'Failed to load more documents'));
    } finally {
      setLoadingMore(null);
    }
  };

  const loadMoreTimeline = async () => {
    if (!id || loadingMore) return;
    setLoadingMore('timeline');
    try {
      const nextPage = timelinePage + 1;
      const res = await patientsApi.getTimeline(id, {
        page: nextPage,
        limit: PAGE_SIZE,
        eventType: timelineType || undefined,
        startDate: timelineFrom || undefined,
        endDate: timelineTo || undefined,
      });
      const rows = Array.isArray(res) ? res : res.data || [];
      setTimeline((prev) => appendUnique(prev, rows));
      setTimelinePage(nextPage);
      setTimelineTotal(res.meta?.total ?? timeline.length + rows.length);
      setTimelineError(null);
    } catch (err) {
      setTimelineError(toFriendlyError(err, 'Failed to load more timeline events'));
    } finally {
      setLoadingMore(null);
    }
  };

  const progressEntries = useMemo<ProgressEntry[]>(() => {
    const rows: ProgressEntry[] = [];
    for (const c of cases) {
      for (const entry of c.progress || []) {
        rows.push({ ...entry, caseId: c.id, caseTitle: c.title });
      }
    }
    return rows.sort((a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime());
  }, [cases]);

  const soapEntries = useMemo<SoapEntry[]>(() => {
    const rows: SoapEntry[] = [];
    for (const c of cases) {
      for (const session of c.sessions || []) {
        for (const note of session.notes || []) {
          rows.push({ note, caseId: c.id, caseTitle: c.title, session });
        }
      }
    }
    return rows.sort((a, b) => new Date(b.note.createdAt).getTime() - new Date(a.note.createdAt).getTime());
  }, [cases]);

  const billSummary = useMemo(() => {
    const open = invoices.filter((inv) => inv.status !== 'CANCELLED');
    return {
      // Credit notes (negative totals) are listed in the table but do not reduce the gross billed total,
      // so the summary stays consistent: billed = paid + outstanding.
      billed: open.reduce((sum, inv) => sum + Math.max(0, Number(inv.grandTotal || 0)), 0),
      paid: open.reduce((sum, inv) => sum + Number(inv.paidAmount || 0), 0),
      outstanding: open.reduce((sum, inv) => sum + Number(inv.outstanding || 0), 0),
    };
  }, [invoices]);

  const purchaseSummary = useMemo(
    () => ({
      count: sales.length,
      quantity: sales.reduce((sum, sale) => sum + Number(sale.quantity || 0), 0),
      total: sales.reduce((sum, sale) => sum + Number(sale.totalPrice || 0), 0),
    }),
    [sales],
  );

  const tabs: Array<{ key: TabKey; label: string; count: number; icon: typeof History }> = [
    { key: 'visits', label: 'Visits', count: visits.length, icon: Stethoscope },
    { key: 'therapy', label: 'Therapy', count: cases.length, icon: Pill },
    { key: 'progress', label: 'Progress', count: progressEntries.length, icon: Activity },
    { key: 'soap', label: 'SOAP Notes', count: soapEntries.length, icon: FileText },
    { key: 'bills', label: 'Bills', count: invoices.length, icon: CreditCard },
    { key: 'purchases', label: 'Purchases', count: sales.length, icon: ShoppingCart },
    { key: 'documents', label: 'Documents', count: documents.length, icon: FileText },
    { key: 'timeline', label: 'Timeline', count: timeline.length, icon: Clock },
  ];

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
      </div>
    );
  }

  if (pageError || !patient) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-700 flex items-center gap-2">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{pageError || 'Patient not found'}</span>
          <Link to="/patients" className="ml-4 text-blue-600 hover:text-blue-500">
            Back to patients
          </Link>
        </div>
      </div>
    );
  }

  const patientMeta = [
    ageFromDob(patient.dateOfBirth) != null ? `${ageFromDob(patient.dateOfBirth)} years` : null,
    patient.gender ? friendlyLabel(patient.gender) : null,
    patient.phone || null,
  ].filter(Boolean);

  const canUploadDocuments = canAccess(`/patients/${patient.id}/documents`);
  const timelineHasFilters = Boolean(timelineType || timelineFrom || timelineTo);

  return (
    <div>
      {/* Print view: complete summary of all loaded records */}
      <div className="hidden print:block">
        <PrintHistory
          patient={patient}
          visits={visits}
          cases={cases}
          progressEntries={progressEntries}
          soapEntries={soapEntries}
          invoices={invoices}
          sales={sales}
          documents={documents}
          timeline={timeline}
          billSummary={billSummary}
          purchaseSummary={purchaseSummary}
        />
      </div>

      <div className="space-y-6 print:hidden">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="p-2 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-600"
              aria-label="Go back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                  <History className="w-6 h-6 text-blue-600" />
                  {patient.name}
                </h1>
                <span className="font-mono text-sm text-gray-500 bg-gray-100 rounded-lg px-2 py-1">
                  {patient.patientNumber}
                </span>
              </div>
              <p className="text-sm text-gray-500 mt-1">
                Complete patient history
                {patientMeta.length > 0 ? ` · ${patientMeta.join(' · ')}` : ''}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 ml-11">
            <button type="button" onClick={handleRefresh} className="btn-secondary text-xs font-semibold py-1.5 px-3">
              <RefreshCw className="w-3.5 h-3.5 mr-1" />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="btn-secondary text-xs font-semibold py-1.5 px-3"
              title="Print this page, or save it as a PDF from the print dialog"
            >
              <Printer className="w-3.5 h-3.5 mr-1" />
              Print / Save as PDF
            </button>
            <Link to={`/patients/${patient.id}`} className="btn-secondary text-xs font-semibold py-1.5 px-3">
              Patient profile
            </Link>
            <Link to={`/patients/${patient.id}/edit`} className="btn-outline text-xs font-semibold py-1.5 px-3">
              Edit details
            </Link>
          </div>
        </div>

        {/* Tabs */}
        <div className="border-b border-gray-200 overflow-x-auto">
          <div className="flex items-center gap-1 min-w-max">
            {tabs.map((tab) => {
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => selectTab(tab.key)}
                  className={`px-3.5 py-2.5 text-sm font-medium border-b-2 inline-flex items-center gap-1.5 whitespace-nowrap ${
                    active ? 'border-blue-600 text-blue-700' : 'border-transparent text-gray-500 hover:text-gray-800'
                  }`}
                >
                  <tab.icon className="w-4 h-4" />
                  {tab.label}
                  <span
                    className={`text-[11px] font-semibold rounded-full px-1.5 py-0.5 ${
                      active ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Visits */}
        {activeTab === 'visits' && (
          <div className="space-y-3">
            {sectionErrors.visits ? (
              <SectionError message={sectionErrors.visits} />
            ) : visits.length === 0 ? (
              <EmptyState
                icon={Stethoscope}
                title="No OP visits recorded"
                hint="OP registrations and review visits for this patient will appear here."
              />
            ) : (
              <>
                {visits.map((opCase) => (
                  <VisitCard
                    key={opCase.id}
                    opCase={opCase}
                    canOpenReceipt={canAccess(`/patients/op-receipt/${opCase.id}`)}
                    canOpenVisit={canAccess(`/patients/op-visit/${opCase.id}`)}
                  />
                ))}
                <LoadMore
                  loaded={visits.length}
                  total={visitsTotal}
                  label="visits"
                  loading={loadingMore === 'visits'}
                  onClick={loadMoreVisits}
                />
              </>
            )}
          </div>
        )}

        {/* Therapy */}
        {activeTab === 'therapy' && (
          <div className="space-y-4">
            {sectionErrors.therapy && <SectionError message={sectionErrors.therapy} />}
            {cases.length === 0 && !sectionErrors.therapy ? (
              <EmptyState
                icon={Pill}
                title="No therapy cases"
                hint="Therapy programs registered for this patient will appear here."
              />
            ) : (
              <>
                {cases.map((therapyCase) => (
                  <TherapyCaseCard
                    key={therapyCase.id}
                    therapyCase={therapyCase}
                    canOpenCase={canAccess(`/therapy/${therapyCase.id}`)}
                  />
                ))}
                {casesTotal > cases.length && (
                  <LoadMore
                    loaded={cases.length}
                    total={casesTotal}
                    label="therapy cases"
                    loading={loadingMore === 'therapy'}
                    onClick={loadMoreCases}
                  />
                )}
              </>
            )}
          </div>
        )}

        {/* Progress */}
        {activeTab === 'progress' && (
          <div className="space-y-4">
            {sectionErrors.progress ? (
              <SectionError message={sectionErrors.progress} />
            ) : progressEntries.length === 0 ? (
              <EmptyState
                icon={Activity}
                title="No therapy progress recorded"
                hint="Progress metrics recorded by therapists will appear here."
              />
            ) : (
              <div className="card overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead className="bg-gray-50 text-xs text-gray-600 uppercase">
                    <tr>
                      <th className="px-4 py-3 text-left">Date</th>
                      <th className="px-4 py-3 text-left">Therapy case</th>
                      <th className="px-4 py-3 text-left">Metric</th>
                      <th className="px-4 py-3 text-left">Value</th>
                      <th className="px-4 py-3 text-left">Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {progressEntries.map((entry) => (
                      <tr key={entry.id} className="align-top">
                        <td className="px-4 py-3 whitespace-nowrap text-gray-600">
                          {formatDateTime(entry.recordedAt)}
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-medium text-gray-900">{entry.caseTitle}</span>
                        </td>
                        <td className="px-4 py-3 text-gray-800">{entry.metric}</td>
                        <td className="px-4 py-3 font-semibold text-gray-900">
                          {entry.value !== undefined && entry.value !== null && entry.value !== ''
                            ? String(entry.value)
                            : '—'}
                        </td>
                        <td className="px-4 py-3 text-gray-600 whitespace-pre-wrap max-w-md">
                          {entry.note || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* SOAP notes */}
        {activeTab === 'soap' && (
          <div className="space-y-4">
            <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-900">
              SOAP notes are clinical records of therapy sessions. Notes marked as AI draft are not final until a
              doctor or therapist reviews them.
            </div>
            {sectionErrors.soap ? (
              <SectionError message={sectionErrors.soap} />
            ) : soapEntries.length === 0 ? (
              <EmptyState
                icon={FileText}
                title="No SOAP notes recorded"
                hint="Therapy session notes (Subjective, Objective, Activities, Observations, Progress, Challenges, Next plan) will appear here."
              />
            ) : (
              soapEntries.map(({ note, caseTitle, session }) => (
                <div key={note.id} className="card p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-gray-900">{caseTitle}</p>
                      <p className="text-xs text-gray-500 mt-0.5">
                        Session {formatDateTime(session.scheduledAt)}
                        {' · '}
                        {note.authoredBy?.name || note.therapist?.name || 'Unknown author'}
                        {note.authoredBy?.staffType ? ` (${authorRole(note.authoredBy.staffType)})` : ''}
                        {' · written '}
                        {formatDateTime(note.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {note.isAiDraft && !note.aiReviewed && <span className="badge-warning">AI draft</span>}
                      {note.isAiDraft && note.aiReviewed && <span className="badge-success">AI reviewed</span>}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
                    {SOAP_FIELDS.map((field) => {
                      const value = note[field.key];
                      if (!value || typeof value !== 'string') return null;
                      return (
                        <div key={field.key} className="rounded-lg bg-slate-50 border border-slate-100 p-2">
                          <p className="text-[11px] uppercase tracking-wide text-slate-400 font-semibold">
                            {field.label}
                          </p>
                          <p className="text-slate-800 whitespace-pre-wrap mt-0.5">{value}</p>
                        </div>
                      );
                    })}
                  </div>
                  {!SOAP_FIELDS.some((field) => {
                    const value = note[field.key];
                    return value && typeof value === 'string';
                  }) && <p className="text-xs text-gray-500 italic">No note text recorded.</p>}
                </div>
              ))
            )}
          </div>
        )}

        {/* Bills */}
        {activeTab === 'bills' && (
          <div className="space-y-4">
            {sectionErrors.bills ? (
              <SectionError message={sectionErrors.bills} />
            ) : invoices.length === 0 ? (
              <EmptyState
                icon={CreditCard}
                title="No bills found"
                hint="OP visits, therapy packages, product sales, and other invoices for this patient will appear here."
              />
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="card p-4">
                    <p className="text-xs text-gray-500">Total billed</p>
                    <p className="text-2xl font-bold text-gray-900 mt-1">{money(billSummary.billed)}</p>
                  </div>
                  <div className="card p-4">
                    <p className="text-xs text-gray-500">Paid</p>
                    <p className="text-2xl font-bold text-emerald-700 mt-1">{money(billSummary.paid)}</p>
                  </div>
                  <div className="card p-4">
                    <p className="text-xs text-gray-500">Outstanding</p>
                    <p
                      className={`text-2xl font-bold mt-1 ${
                        billSummary.outstanding > 0 ? 'text-rose-700' : 'text-gray-900'
                      }`}
                    >
                      {money(billSummary.outstanding)}
                    </p>
                  </div>
                </div>

                {billError && <SectionError message={billError} />}

                <div className="card overflow-x-auto">
                  <BillTable invoices={invoices} canOpenInvoice={canAccess} onError={setBillError} />
                </div>
                <LoadMore
                  loaded={invoices.length}
                  total={invoicesTotal}
                  label="bills"
                  loading={loadingMore === 'bills'}
                  onClick={loadMoreInvoices}
                />
              </>
            )}
          </div>
        )}

        {/* Purchases */}
        {activeTab === 'purchases' && (
          <div className="space-y-4">
            {sectionErrors.purchases ? (
              <SectionError message={sectionErrors.purchases} />
            ) : sales.length === 0 ? (
              <EmptyState
                icon={ShoppingCart}
                title="No product purchases"
                hint="Products sold to this patient will appear here."
              />
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="card p-4">
                    <p className="text-xs text-gray-500">Purchases</p>
                    <p className="text-2xl font-bold text-gray-900 mt-1">{purchaseSummary.count}</p>
                  </div>
                  <div className="card p-4">
                    <p className="text-xs text-gray-500">Total items</p>
                    <p className="text-2xl font-bold text-gray-900 mt-1">{purchaseSummary.quantity}</p>
                  </div>
                  <div className="card p-4">
                    <p className="text-xs text-gray-500">Total amount</p>
                    <p className="text-2xl font-bold text-gray-900 mt-1">{money(purchaseSummary.total)}</p>
                  </div>
                </div>

                <div className="card overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead className="bg-gray-50 text-xs text-gray-600 uppercase">
                      <tr>
                        <th className="px-4 py-3 text-left">Date</th>
                        <th className="px-4 py-3 text-left">Product</th>
                        <th className="px-4 py-3 text-left">SKU</th>
                        <th className="px-4 py-3 text-right">Qty</th>
                        <th className="px-4 py-3 text-right">Unit price</th>
                        <th className="px-4 py-3 text-right">Total</th>
                        <th className="px-4 py-3 text-right">Invoice</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {sales.map((sale) => (
                        <tr key={sale.id}>
                          <td className="px-4 py-3 whitespace-nowrap text-gray-600">{formatDateTime(sale.soldAt)}</td>
                          <td className="px-4 py-3 font-medium text-gray-900">{sale.product?.name || 'Product'}</td>
                          <td className="px-4 py-3 text-gray-500 font-mono text-xs">{sale.product?.sku || '—'}</td>
                          <td className="px-4 py-3 text-right">{sale.quantity}</td>
                          <td className="px-4 py-3 text-right">{money(sale.unitPrice)}</td>
                          <td className="px-4 py-3 text-right font-semibold">{money(sale.totalPrice)}</td>
                          <td className="px-4 py-3 text-right">
                            {sale.invoiceId && canAccess(`/billing/${sale.invoiceId}`) ? (
                              <Link
                                to={`/billing/${sale.invoiceId}`}
                                className="text-blue-600 hover:underline text-xs font-medium"
                              >
                                View bill
                              </Link>
                            ) : (
                              <span className="text-gray-400 text-xs">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <LoadMore
                  loaded={sales.length}
                  total={salesTotal}
                  label="purchases"
                  loading={loadingMore === 'purchases'}
                  onClick={loadMoreSales}
                />
              </>
            )}
          </div>
        )}

        {/* Documents */}
        {activeTab === 'documents' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-gray-500">Files uploaded for this patient.</p>
              {canUploadDocuments && (
                <Link
                  to={`/patients/${patient.id}/documents`}
                  className="btn-secondary text-xs font-semibold py-1.5 px-3"
                >
                  Manage documents
                </Link>
              )}
            </div>
            {docError && <SectionError message={docError} />}
            {sectionErrors.documents ? (
              <SectionError message={sectionErrors.documents} />
            ) : documents.length === 0 ? (
              <EmptyState
                icon={FileText}
                title="No documents uploaded"
                hint="Reports, prescriptions, and scans for this patient will appear here."
              />
            ) : (
              <>
                <div className="card divide-y divide-gray-200 overflow-hidden">
                  {documents.map((doc) => (
                    <div key={doc.id} className="flex items-center gap-4 p-4 hover:bg-gray-50 transition-colors">
                      <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center shrink-0">
                        <FileText className="w-5 h-5 text-blue-600" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">{doc.fileName}</p>
                        <div className="flex flex-wrap items-center gap-2 mt-1">
                          <span className="badge-info">{friendlyLabel(doc.category)}</span>
                          <span className="text-xs text-gray-400">{(doc.sizeBytes / 1024).toFixed(1)} KB</span>
                          <span className="text-xs text-gray-400">{formatDate(doc.uploadedAt)}</span>
                          {doc.uploadedBy?.name && (
                            <span className="text-xs text-gray-400">by {doc.uploadedBy.name}</span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setDocError(null);
                          documentsApi.download(doc.id).catch((err) => {
                            setDocError(toFriendlyError(err, 'Download failed'));
                          });
                        }}
                        className="p-2 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50"
                        aria-label={`Download ${doc.fileName}`}
                      >
                        <Download className="w-5 h-5" />
                      </button>
                    </div>
                  ))}
                </div>
                <LoadMore
                  loaded={documents.length}
                  total={documentsTotal}
                  label="documents"
                  loading={loadingMore === 'documents'}
                  onClick={loadMoreDocuments}
                />
              </>
            )}
          </div>
        )}

        {/* Timeline */}
        {activeTab === 'timeline' && (
          <div className="space-y-4">
            <div className="card p-4 flex flex-wrap items-end gap-3">
              <div>
                <label htmlFor="timelineType" className="label">
                  Event type
                </label>
                <select
                  id="timelineType"
                  className="input"
                  value={timelineType}
                  onChange={(e) => setTimelineType(e.target.value)}
                >
                  <option value="">All events</option>
                  {TIMELINE_TYPES.map((type) => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="timelineFrom" className="label">
                  From date
                </label>
                <input
                  id="timelineFrom"
                  type="date"
                  className="input"
                  value={timelineFrom}
                  onChange={(e) => setTimelineFrom(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="timelineTo" className="label">
                  To date
                </label>
                <input
                  id="timelineTo"
                  type="date"
                  className="input"
                  value={timelineTo}
                  onChange={(e) => setTimelineTo(e.target.value)}
                />
              </div>
              {timelineHasFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setTimelineType('');
                    setTimelineFrom('');
                    setTimelineTo('');
                  }}
                  className="btn-ghost text-xs font-semibold py-2 px-3"
                >
                  Clear filters
                </button>
              )}
              <span className="text-xs text-gray-500 ml-auto pb-2">
                {timelineLoading ? 'Loading...' : `Showing ${timeline.length} of ${timelineTotal} events`}
              </span>
            </div>

            {timelineError ? (
              <SectionError message={timelineError} />
            ) : timelineLoading && timeline.length === 0 ? (
              <div className="card p-10 flex justify-center">
                <Loader2 className="w-6 h-6 text-blue-600 animate-spin" />
              </div>
            ) : timeline.length === 0 ? (
              <EmptyState
                icon={Clock}
                title={timelineHasFilters ? 'No activity matches these filters' : 'No activity recorded'}
                hint={
                  timelineHasFilters
                    ? 'Try a wider date range or another event type.'
                    : 'OP visits, therapy sessions, notes, invoices, and other events will appear in this timeline.'
                }
              />
            ) : (
              <>
                <div className="card p-4">
                  <div className="space-y-4">
                    {timeline.map((event) => (
                      <div key={event.id} className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center shrink-0">
                          <Clock className="w-4 h-4 text-gray-500" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-medium text-gray-900">
                              {event.title || friendlyLabel(event.eventType)}
                            </p>
                            {event.eventType && <span className="badge-gray">{friendlyLabel(event.eventType)}</span>}
                          </div>
                          {event.description && (
                            <p className="text-sm text-gray-600 whitespace-pre-wrap mt-0.5">{event.description}</p>
                          )}
                          <p className="text-xs text-gray-400 mt-1">{formatDateTime(event.occurredAt)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                <LoadMore
                  loaded={timeline.length}
                  total={timelineTotal}
                  label="events"
                  loading={loadingMore === 'timeline'}
                  onClick={loadMoreTimeline}
                />
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function VisitCard({
  opCase,
  canOpenReceipt,
  canOpenVisit,
}: {
  opCase: OpCase;
  canOpenReceipt: boolean;
  canOpenVisit: boolean;
}) {
  const [open, setOpen] = useState(false);
  const diagnoses = opCase.diagnoses || [];
  const notes = opCase.notes || [];
  const prescriptions = opCase.prescriptions || [];
  const visitLog = opCase.visits || [];
  const followUps = opCase.followUps || [];
  const vitalsEntries =
    opCase.vitals && typeof opCase.vitals === 'object'
      ? Object.entries(opCase.vitals).filter(
          ([key, value]) =>
            key !== 'paymentMethod' && value !== undefined && value !== null && value !== '' && typeof value !== 'object',
        )
      : [];
  const hasDetails =
    diagnoses.length > 0 ||
    notes.length > 0 ||
    prescriptions.length > 0 ||
    visitLog.length > 0 ||
    followUps.length > 0 ||
    vitalsEntries.length > 0;

  return (
    <div className="card p-4 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold text-gray-900">{formatDateTime(opCase.createdAt)}</p>
            <span className={opCase.status === 'CLOSED' ? 'badge-gray' : 'badge-info'}>
              {opCase.status || 'OPEN'}
            </span>
            {opCase.invoiceNumber && (
              <span className="text-xs text-gray-500 font-mono">Invoice {opCase.invoiceNumber}</span>
            )}
          </div>
          <p className="text-sm text-gray-700 mt-1">{opCase.chiefComplaint || 'OP visit'}</p>
          <p className="text-xs text-gray-500 mt-1">
            {opCase.provider?.name ? doctorLabel(opCase.provider.name) : 'Doctor not assigned'}
            {diagnoses.length > 0
              ? ` · ${diagnoses
                  .slice(0, 2)
                  .map((d) => d.description)
                  .join(', ')}`
              : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canOpenVisit && (
            <Link
              to={`/patients/op-visit/${opCase.id}`}
              className="btn-secondary text-xs font-semibold py-1.5 px-3"
            >
              <Stethoscope className="w-3.5 h-3.5 mr-1" />
              Open visit
            </Link>
          )}
          {canOpenReceipt && (
            <Link
              to={`/patients/op-receipt/${opCase.id}`}
              className="btn-secondary text-xs font-semibold py-1.5 px-3"
            >
              <ExternalLink className="w-3.5 h-3.5 mr-1" />
              Receipt
            </Link>
          )}
          {hasDetails && (
            <button
              type="button"
              onClick={() => setOpen((value) => !value)}
              className="btn-outline text-xs font-semibold py-1.5 px-3"
            >
              {open ? <ChevronUp className="w-3.5 h-3.5 mr-1" /> : <ChevronDown className="w-3.5 h-3.5 mr-1" />}
              {open ? 'Hide details' : 'View details'}
            </button>
          )}
        </div>
      </div>

      {open && (
        <div className="border-t border-gray-100 pt-3 space-y-3">
          {vitalsEntries.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1.5">Vitals</p>
              <div className="flex flex-wrap gap-2">
                {vitalsEntries.map(([key, value]) => (
                  <span
                    key={key}
                    className="text-xs bg-gray-50 border border-gray-200 rounded-lg px-2 py-1 text-gray-700"
                  >
                    <span className="text-gray-500">{friendlyLabel(key)}:</span> {String(value)}
                  </span>
                ))}
              </div>
            </div>
          )}

          {diagnoses.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1.5">Diagnoses</p>
              <ul className="space-y-1">
                {diagnoses.map((d) => (
                  <li key={d.id} className="text-sm text-gray-800">
                    {d.code && <span className="font-mono text-xs text-gray-500 mr-1.5">{d.code}</span>}
                    {d.description}
                    <span className="ml-2 text-[11px] text-gray-400">{d.type}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {notes.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1.5">Clinical notes</p>
              <div className="space-y-2">
                {notes.map((note) => (
                  <div key={note.id} className="rounded-lg bg-slate-50 border border-slate-100 p-2.5">
                    <p className="text-sm text-slate-800 whitespace-pre-wrap">{note.content}</p>
                    <p className="text-[11px] text-gray-400 mt-1">{formatDateTime(note.createdAt)}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {prescriptions.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1.5">Prescriptions</p>
              <div className="space-y-2">
                {prescriptions.map((prescription) => (
                  <div key={prescription.id} className="rounded-lg border border-gray-200 p-2.5">
                    {prescription.notes && (
                      <p className="text-xs text-gray-600 mb-2 whitespace-pre-wrap">{prescription.notes}</p>
                    )}
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead className="text-gray-500">
                          <tr>
                            <th className="text-left py-1 pr-3">Drug</th>
                            <th className="text-left py-1 pr-3">Dosage</th>
                            <th className="text-left py-1 pr-3">Frequency</th>
                            <th className="text-left py-1 pr-3">Duration</th>
                            <th className="text-left py-1">Instructions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(prescription.items || []).map((item) => (
                            <tr key={item.id} className="border-t border-gray-100">
                              <td className="py-1 pr-3 font-medium text-gray-900">{item.drugName}</td>
                              <td className="py-1 pr-3 text-gray-700">{item.dosage || '—'}</td>
                              <td className="py-1 pr-3 text-gray-700">{item.frequency || '—'}</td>
                              <td className="py-1 pr-3 text-gray-700">{item.duration || '—'}</td>
                              <td className="py-1 text-gray-700">{item.instructions || '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <p className="text-[11px] text-gray-400 mt-1.5">{formatDateTime(prescription.createdAt)}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {visitLog.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1.5">Visit log</p>
              <ul className="space-y-1.5">
                {visitLog.map((visit) => (
                  <li key={visit.id} className="text-sm text-gray-700">
                    <span className="text-xs text-gray-500 mr-2">{formatDateTime(visit.visitedAt)}</span>
                    {visit.notes || '—'}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {followUps.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1.5">Follow-ups</p>
              <ul className="space-y-1.5">
                {followUps.map((followUp) => (
                  <li key={followUp.id} className="text-sm text-gray-700 flex flex-wrap items-center gap-2">
                    <span>{formatDate(followUp.dueDate)}</span>
                    <span className="badge-gray">{friendlyLabel(followUp.status)}</span>
                    {followUp.reason && <span className="text-gray-600">{followUp.reason}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {!hasDetails && <p className="text-xs text-gray-500 italic">No further details recorded for this visit.</p>}
        </div>
      )}
    </div>
  );
}

function TherapyCaseCard({
  therapyCase,
  canOpenCase,
}: {
  therapyCase: TherapyCase;
  canOpenCase: boolean;
}) {
  const [showSessions, setShowSessions] = useState(false);
  const sessions = [...(therapyCase.sessions || [])].sort(
    (a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime(),
  );
  const finished = sessions.filter((s) => s.status === 'COMPLETED');
  const attended = finished.filter((s) => s.attendance && ATTENDED_STATUSES.has(s.attendance.status));
  const attendancePercent = finished.length > 0 ? Math.round((attended.length / finished.length) * 100) : null;
  const packages = therapyCase.packages || [];
  const totalSessions = therapyCase._count?.sessions ?? sessions.length;

  return (
    <div className="card p-4 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-base font-semibold text-gray-900">{therapyCase.title}</p>
            <span className={CASE_BADGE[therapyCase.status] || 'badge-gray'}>
              {friendlyLabel(therapyCase.status)}
            </span>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            {therapyCase.therapist?.name ? doctorLabel(therapyCase.therapist.name) : 'Doctor not assigned'}
            {' · started '}
            {formatDate(therapyCase.createdAt)}
            {' · '}
            {totalSessions} session{totalSessions === 1 ? '' : 's'}
            {attendancePercent != null ? ` · attendance ${attendancePercent}%` : ''}
          </p>
          {therapyCase.assessment && (
            <p className="text-sm text-gray-700 mt-2 whitespace-pre-wrap">{therapyCase.assessment}</p>
          )}
        </div>
        {canOpenCase && (
          <Link
            to={`/therapy/${therapyCase.id}`}
            className="btn-secondary text-xs font-semibold py-1.5 px-3 whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5 mr-1" />
            Open therapy case
          </Link>
        )}
      </div>

      {packages.length > 0 && (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1.5">Packages</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {packages.map((pkg) => {
              const total = Number(pkg.totalSessions || 0);
              const used = Number(pkg.usedSessions || 0);
              const remaining =
                pkg.remainingSessions != null ? Number(pkg.remainingSessions) : Math.max(0, total - used);
              const percent = total > 0 ? Math.min(100, Math.round((used / total) * 100)) : 0;
              return (
                <div key={pkg.id} className="rounded-lg border border-gray-200 p-3 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium text-gray-900 flex items-center gap-1.5">
                      <Package className="w-3.5 h-3.5 text-gray-400" />
                      {pkg.package?.name || 'Therapy package'}
                    </p>
                  </div>
                  <div className="flex justify-between text-xs text-gray-600">
                    <span>
                      {used}/{total} used
                    </span>
                    <span className={remaining === 0 ? 'text-rose-700 font-semibold' : 'font-medium'}>
                      {remaining} left
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden">
                    <div className="h-full rounded-full bg-indigo-600" style={{ width: `${percent}%` }} />
                  </div>
                  <p className="text-[11px] text-gray-400">
                    Purchased {formatDate(pkg.purchasedAt)}
                    {pkg.expiryDate ? ` · expires ${formatDate(pkg.expiryDate)}` : ''}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div>
        {sessions.length === 0 ? (
          <p className="text-xs text-gray-500 italic">No therapy sessions scheduled yet.</p>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setShowSessions((value) => !value)}
              className="text-xs font-medium text-blue-600 hover:underline inline-flex items-center gap-1"
            >
              {showSessions ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              {showSessions ? 'Hide sessions' : `Show sessions (${sessions.length})`}
            </button>
            {showSessions && (
              <div className="mt-2 overflow-x-auto border border-gray-200 rounded-lg">
                <table className="min-w-full text-xs">
                  <thead className="bg-gray-50 text-gray-600">
                    <tr>
                      <th className="px-3 py-2 text-left">Date</th>
                      <th className="px-3 py-2 text-left">Doctor</th>
                      <th className="px-3 py-2 text-left">Coverage</th>
                      <th className="px-3 py-2 text-left">Status</th>
                      <th className="px-3 py-2 text-left">Attendance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {sessions.map((session) => (
                      <tr key={session.id}>
                        <td className="px-3 py-2 whitespace-nowrap text-gray-700">
                          {formatDateTime(session.scheduledAt)}
                        </td>
                        <td className="px-3 py-2 text-gray-700">
                          {session.doctor?.name ? doctorLabel(session.doctor.name) : '—'}
                        </td>
                        <td className="px-3 py-2 text-gray-600">
                          {session.patientPackageId ? 'Package' : 'Session-wise'}
                        </td>
                        <td className="px-3 py-2">
                          <span className={SESSION_BADGE[session.status] || 'badge-gray'}>
                            {friendlyLabel(session.status)}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-gray-700">
                          {session.attendance ? friendlyLabel(session.attendance.status) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function BillTable({
  invoices,
  canOpenInvoice,
  onError,
}: {
  invoices: Invoice[];
  canOpenInvoice: (path: string) => boolean;
  onError: (message: string | null) => void;
}) {
  const [openId, setOpenId] = useState<string | null>(null);

  const downloadPdf = (invoice: Invoice) => {
    onError(null);
    billingApi.downloadInvoicePdf(invoice.id, invoice.invoiceNumber || invoice.id).catch((err) => {
      onError(toFriendlyError(err, 'Could not download invoice PDF'));
    });
  };

  return (
    <table className="min-w-full text-sm">
      <thead className="bg-gray-50 text-xs text-gray-600 uppercase">
        <tr>
          <th className="px-4 py-3 text-left">Invoice #</th>
          <th className="px-4 py-3 text-left">Date</th>
          <th className="px-4 py-3 text-left">Items</th>
          <th className="px-4 py-3 text-right">Total</th>
          <th className="px-4 py-3 text-right">Paid</th>
          <th className="px-4 py-3 text-right">Due</th>
          <th className="px-4 py-3 text-left">Status</th>
          <th className="px-4 py-3 text-right">Actions</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-gray-100">
        {invoices.map((invoice) => {
          const open = openId === invoice.id;
          const items = invoice.items || [];
          const payments = invoice.payments || [];
          const itemCount = items.reduce((sum, item) => sum + Number(item.quantity || 1), 0);
          return (
            <Fragment key={invoice.id}>
              <tr className="align-top">
                <td className="px-4 py-3 font-mono text-xs font-medium text-blue-700 whitespace-nowrap">
                  {invoice.invoiceNumber || '—'}
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-gray-600">{formatDate(invoice.issueDate)}</td>
                <td className="px-4 py-3 text-gray-700">
                  {items.length > 0 ? (
                    <>
                      <span className="font-medium">
                        {itemCount} item{itemCount === 1 ? '' : 's'}
                      </span>
                      {items[0]?.description && (
                        <span className="block text-xs text-gray-500 truncate max-w-[220px]">
                          {items[0].description}
                          {items.length > 1 ? ` +${items.length - 1} more` : ''}
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="text-gray-400">—</span>
                  )}
                </td>
                <td className="px-4 py-3 text-right font-semibold text-gray-900 whitespace-nowrap">
                  {money(invoice.grandTotal)}
                </td>
                <td className="px-4 py-3 text-right text-emerald-700 whitespace-nowrap">
                  {money(invoice.paidAmount)}
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  <span
                    className={Number(invoice.outstanding || 0) > 0 ? 'text-rose-700 font-semibold' : 'text-gray-500'}
                  >
                    {money(invoice.outstanding)}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className={INVOICE_BADGE[invoice.status] || 'badge-gray'}>
                    {friendlyLabel(invoice.status)}
                  </span>
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setOpenId(open ? null : invoice.id)}
                      className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-800"
                      aria-label={open ? 'Hide invoice details' : 'Show invoice details'}
                      title={open ? 'Hide details' : 'View details'}
                    >
                      {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadPdf(invoice)}
                      className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 hover:text-blue-700"
                      aria-label={`Download invoice ${invoice.invoiceNumber || ''} PDF`}
                      title="Download PDF"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                    {canOpenInvoice(`/billing/${invoice.id}`) && (
                      <Link
                        to={`/billing/${invoice.id}`}
                        className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 hover:text-blue-700"
                        aria-label={`Open invoice ${invoice.invoiceNumber || ''}`}
                        title="Open invoice"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </Link>
                    )}
                  </div>
                </td>
              </tr>
              {open && (
                <tr className="bg-gray-50/60">
                  <td colSpan={8} className="px-4 py-4">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1.5">
                          Bill items
                        </p>
                        {items.length === 0 ? (
                          <p className="text-xs text-gray-500 italic">No items recorded.</p>
                        ) : (
                          <div className="overflow-x-auto border border-gray-200 rounded-lg bg-white">
                            <table className="min-w-full text-xs">
                              <thead className="bg-gray-50 text-gray-600">
                                <tr>
                                  <th className="px-3 py-2 text-left">Description</th>
                                  <th className="px-3 py-2 text-left">Type</th>
                                  <th className="px-3 py-2 text-right">Qty</th>
                                  <th className="px-3 py-2 text-right">Amount</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-gray-100">
                                {items.map((item) => (
                                  <tr key={item.id}>
                                    <td className="px-3 py-2 text-gray-800">{item.description}</td>
                                    <td className="px-3 py-2 text-gray-500">{friendlyLabel(item.billableType)}</td>
                                    <td className="px-3 py-2 text-right">{item.quantity}</td>
                                    <td className="px-3 py-2 text-right font-medium">{money(item.lineTotal)}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1.5">
                          Payments
                        </p>
                        {payments.length === 0 ? (
                          <p className="text-xs text-gray-500 italic">No payments recorded.</p>
                        ) : (
                          <ul className="space-y-1.5">
                            {payments.map((payment) => (
                              <li
                                key={payment.id}
                                className="flex flex-wrap items-center justify-between gap-2 text-xs bg-white border border-gray-200 rounded-lg px-3 py-2"
                              >
                                <span className="text-gray-600">
                                  {formatDateTime(payment.paidAt)} · {friendlyLabel(payment.method)}
                                  {payment.reference ? ` · ${payment.reference}` : ''}
                                </span>
                                <span className="flex items-center gap-2">
                                  <span className="font-semibold text-gray-900">{money(payment.amount)}</span>
                                  <span
                                    className={
                                      payment.status === 'SUCCESS'
                                        ? 'badge-success'
                                        : payment.status === 'REFUNDED'
                                          ? 'badge-gray'
                                          : 'badge-warning'
                                    }
                                  >
                                    {friendlyLabel(payment.status)}
                                  </span>
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                        {invoice.notes && (
                          <p className="text-xs text-gray-500 mt-2 whitespace-pre-wrap">Note: {invoice.notes}</p>
                        )}
                      </div>
                    </div>
                  </td>
                </tr>
              )}
            </Fragment>
          );
        })}
      </tbody>
    </table>
  );
}

function PrintHistory({
  patient,
  visits,
  cases,
  progressEntries,
  soapEntries,
  invoices,
  sales,
  documents,
  timeline,
  billSummary,
  purchaseSummary,
}: {
  patient: PatientHeader;
  visits: OpCase[];
  cases: TherapyCase[];
  progressEntries: ProgressEntry[];
  soapEntries: SoapEntry[];
  invoices: Invoice[];
  sales: ProductSale[];
  documents: PatientDocument[];
  timeline: PatientTimelineEvent[];
  billSummary: { billed: number; paid: number; outstanding: number };
  purchaseSummary: { count: number; quantity: number; total: number };
}) {
  const age = ageFromDob(patient.dateOfBirth);
  const address = formatAddress(patient.address);

  return (
    <article className="text-gray-900 text-sm space-y-6">
      <header className="border-b border-gray-300 pb-3">
        <h1 className="text-xl font-bold">Patient History Summary</h1>
        <p className="mt-1">
          <span className="font-semibold">{patient.name}</span>
          {patient.patientNumber ? ` · ${patient.patientNumber}` : ''}
        </p>
        <p className="text-xs text-gray-600 mt-1">
          {[
            age != null ? `${age} years` : null,
            patient.gender ? friendlyLabel(patient.gender) : null,
            patient.phone || null,
            patient.email || null,
            address || null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
        <p className="text-xs text-gray-600 mt-1">
          Registered {formatDate(patient.createdAt)} · Generated {formatDateTime(new Date())}
        </p>
      </header>

      <PrintSection title={`OP Visits (${visits.length})`}>
        {visits.length === 0 ? (
          <p className="text-gray-500">None recorded</p>
        ) : (
          <div className="space-y-3">
            {visits.map((c) => (
              <div key={c.id} className="break-inside-avoid border-b border-gray-200 pb-2">
                <p className="font-semibold">
                  {formatDateTime(c.createdAt)} — {c.status === 'CLOSED' ? 'Closed' : 'Open'}
                  {c.provider?.name ? ` — Dr. ${c.provider.name.replace(/^Dr\.?\s*/i, '')}` : ''}
                  {c.invoiceNumber ? ` — Invoice ${c.invoiceNumber}` : ''}
                </p>
                <p>
                  <span className="text-gray-600">Chief complaint:</span> {c.chiefComplaint || 'Not recorded'}
                </p>
                {(c.diagnoses || []).length > 0 && (
                  <p>
                    <span className="text-gray-600">Diagnoses:</span>{' '}
                    {(c.diagnoses || [])
                      .map((d) => `${d.code ? `${d.code} ` : ''}${d.description} (${d.type.toLowerCase()})`)
                      .join('; ')}
                  </p>
                )}
                {(c.prescriptions || []).map((prescription) => (
                  <div key={prescription.id} className="mt-1">
                    <span className="text-gray-600">Prescription:</span>{' '}
                    {(prescription.items || [])
                      .map((item) =>
                        [
                          item.drugName,
                          item.dosage,
                          item.frequency,
                          item.duration,
                          item.instructions,
                        ]
                          .filter(Boolean)
                          .join(' · '),
                      )
                      .join('; ')}
                    {prescription.notes ? ` — ${prescription.notes}` : ''}
                  </div>
                ))}
                {(c.notes || []).map((note) => (
                  <p key={note.id} className="whitespace-pre-wrap">
                    <span className="text-gray-600">Note:</span> {note.content}
                  </p>
                ))}
                {(c.followUps || []).length > 0 && (
                  <p>
                    <span className="text-gray-600">Follow-ups:</span>{' '}
                    {(c.followUps || [])
                      .map(
                        (f) =>
                          `${formatDate(f.dueDate)} (${f.status.toLowerCase()})${f.reason ? ` — ${f.reason}` : ''}`,
                      )
                      .join('; ')}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </PrintSection>

      <PrintSection title={`Therapy (${cases.length} cases)`}>
        {cases.length === 0 ? (
          <p className="text-gray-500">None recorded</p>
        ) : (
          <div className="space-y-3">
            {cases.map((c) => {
              const sessions = c.sessions || [];
              const finished = sessions.filter((s) => s.status === 'COMPLETED');
              const attended = finished.filter((s) => s.attendance && ATTENDED_STATUSES.has(s.attendance.status));
              const pct = finished.length > 0 ? Math.round((attended.length / finished.length) * 100) : null;
              return (
                <div key={c.id} className="break-inside-avoid border-b border-gray-200 pb-2">
                  <p className="font-semibold">
                    {c.title} — {friendlyLabel(c.status)}
                    {c.therapist?.name ? ` — Dr. ${c.therapist.name.replace(/^Dr\.?\s*/i, '')}` : ''}
                  </p>
                  <p>
                    <span className="text-gray-600">Started:</span> {formatDate(c.createdAt)}
                    {' · '}
                    <span className="text-gray-600">Sessions:</span> {sessions.length}
                    {pct != null ? ` · attendance ${pct}%` : ''}
                  </p>
                  {c.assessment && (
                    <p className="whitespace-pre-wrap">
                      <span className="text-gray-600">Assessment:</span> {c.assessment}
                    </p>
                  )}
                  {(c.packages || []).map((pkg) => {
                    const total = Number(pkg.totalSessions || 0);
                    const used = Number(pkg.usedSessions || 0);
                    const remaining =
                      pkg.remainingSessions != null ? Number(pkg.remainingSessions) : Math.max(0, total - used);
                    return (
                      <p key={pkg.id}>
                        <span className="text-gray-600">Package:</span> {pkg.package?.name || 'Therapy package'} —{' '}
                        {used}/{total} used, {remaining} left
                        {pkg.expiryDate ? `, expires ${formatDate(pkg.expiryDate)}` : ''}
                      </p>
                    );
                  })}
                </div>
              );
            })}
          </div>
        )}
      </PrintSection>

      <PrintSection title={`Therapy Progress (${progressEntries.length})`}>
        {progressEntries.length === 0 ? (
          <p className="text-gray-500">None recorded</p>
        ) : (
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr>
                <th className="text-left p-1 border border-gray-300">Date</th>
                <th className="text-left p-1 border border-gray-300">Case</th>
                <th className="text-left p-1 border border-gray-300">Metric</th>
                <th className="text-left p-1 border border-gray-300">Value</th>
                <th className="text-left p-1 border border-gray-300">Note</th>
              </tr>
            </thead>
            <tbody>
              {progressEntries.map((entry) => (
                <tr key={entry.id}>
                  <td className="p-1 border border-gray-300">{formatDate(entry.recordedAt)}</td>
                  <td className="p-1 border border-gray-300">{entry.caseTitle}</td>
                  <td className="p-1 border border-gray-300">{entry.metric}</td>
                  <td className="p-1 border border-gray-300">
                    {entry.value !== undefined && entry.value !== null && entry.value !== ''
                      ? String(entry.value)
                      : '—'}
                  </td>
                  <td className="p-1 border border-gray-300">{entry.note || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </PrintSection>

      <PrintSection title={`SOAP Notes (${soapEntries.length})`}>
        {soapEntries.length === 0 ? (
          <p className="text-gray-500">None recorded</p>
        ) : (
          <div className="space-y-3">
            {soapEntries.map(({ note, caseTitle, session }) => (
              <div key={note.id} className="break-inside-avoid border-b border-gray-200 pb-2">
                <p className="font-semibold">
                  {caseTitle} — Session {formatDate(session.scheduledAt)}
                </p>
                <p className="text-xs text-gray-600">
                  {note.authoredBy?.name || note.therapist?.name || 'Unknown author'}
                  {note.authoredBy?.staffType ? ` (${authorRole(note.authoredBy.staffType)})` : ''} · written{' '}
                  {formatDate(note.createdAt)}
                  {note.isAiDraft ? (note.aiReviewed ? ' · AI reviewed' : ' · AI draft') : ''}
                </p>
                {SOAP_FIELDS.map((field) => {
                  const value = note[field.key];
                  if (!value || typeof value !== 'string') return null;
                  return (
                    <p key={field.key} className="text-xs">
                      <span className="font-semibold">{field.label}:</span> {value}
                    </p>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </PrintSection>

      <PrintSection
        title={`Bills (${invoices.length})`}
        subtitle={`Total billed ${money(billSummary.billed)} · Paid ${money(billSummary.paid)} · Outstanding ${money(
          billSummary.outstanding,
        )}`}
      >
        {invoices.length === 0 ? (
          <p className="text-gray-500">None recorded</p>
        ) : (
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr>
                <th className="text-left p-1 border border-gray-300">Invoice #</th>
                <th className="text-left p-1 border border-gray-300">Date</th>
                <th className="text-left p-1 border border-gray-300">Items</th>
                <th className="text-right p-1 border border-gray-300">Total</th>
                <th className="text-right p-1 border border-gray-300">Paid</th>
                <th className="text-right p-1 border border-gray-300">Due</th>
                <th className="text-left p-1 border border-gray-300">Status</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((inv) => (
                <tr key={inv.id}>
                  <td className="p-1 border border-gray-300">{inv.invoiceNumber || '—'}</td>
                  <td className="p-1 border border-gray-300">{formatDate(inv.issueDate)}</td>
                  <td className="p-1 border border-gray-300">
                    {(inv.items || []).map((item) => item.description).join('; ') || '—'}
                  </td>
                  <td className="p-1 border border-gray-300 text-right">{money(inv.grandTotal)}</td>
                  <td className="p-1 border border-gray-300 text-right">{money(inv.paidAmount)}</td>
                  <td className="p-1 border border-gray-300 text-right">{money(inv.outstanding)}</td>
                  <td className="p-1 border border-gray-300">{friendlyLabel(inv.status)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </PrintSection>

      <PrintSection
        title={`Product Purchases (${purchaseSummary.count})`}
        subtitle={`Total ${formatCurrency(purchaseSummary.total)} · ${purchaseSummary.quantity} item(s)`}
      >
        {sales.length === 0 ? (
          <p className="text-gray-500">None recorded</p>
        ) : (
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr>
                <th className="text-left p-1 border border-gray-300">Date</th>
                <th className="text-left p-1 border border-gray-300">Product</th>
                <th className="text-left p-1 border border-gray-300">SKU</th>
                <th className="text-right p-1 border border-gray-300">Qty</th>
                <th className="text-right p-1 border border-gray-300">Total</th>
              </tr>
            </thead>
            <tbody>
              {sales.map((sale) => (
                <tr key={sale.id}>
                  <td className="p-1 border border-gray-300">{formatDate(sale.soldAt)}</td>
                  <td className="p-1 border border-gray-300">{sale.product?.name || 'Product'}</td>
                  <td className="p-1 border border-gray-300">{sale.product?.sku || '—'}</td>
                  <td className="p-1 border border-gray-300 text-right">{sale.quantity}</td>
                  <td className="p-1 border border-gray-300 text-right">{money(sale.totalPrice)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </PrintSection>

      <PrintSection title={`Documents (${documents.length})`}>
        {documents.length === 0 ? (
          <p className="text-gray-500">None recorded</p>
        ) : (
          <ul className="list-disc pl-5 space-y-0.5 text-xs">
            {documents.map((doc) => (
              <li key={doc.id}>
                {doc.fileName} — {friendlyLabel(doc.category)} — {formatDate(doc.uploadedAt)}
              </li>
            ))}
          </ul>
        )}
      </PrintSection>

      <PrintSection title={`Activity Timeline (${timeline.length} events)`}>
        {timeline.length === 0 ? (
          <p className="text-gray-500">None recorded</p>
        ) : (
          <div className="space-y-1 text-xs">
            {timeline.map((event) => (
              <p key={event.id}>
                <span className="text-gray-600">{formatDateTime(event.occurredAt)}</span> —{' '}
                <span className="font-semibold">{event.title || friendlyLabel(event.eventType)}</span>
                {event.description ? ` — ${event.description}` : ''}
              </p>
            ))}
          </div>
        )}
      </PrintSection>
    </article>
  );
}

function PrintSection({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-1.5">
      <h2 className="text-sm font-bold uppercase tracking-wide border-b border-gray-300 pb-0.5">{title}</h2>
      {subtitle && <p className="text-xs font-medium">{subtitle}</p>}
      {children}
    </section>
  );
}
