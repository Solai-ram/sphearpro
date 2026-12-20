import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle,
  ClipboardList,
  ExternalLink,
  FileText,
  History,
  Loader2,
  Pill,
  Plus,
  Printer,
  Search,
  Stethoscope,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { canAccessPath } from '../../auth/rbac';
import { clinicalApi } from '../../services/clinical';
import { formatDate, formatDateTime } from '../../lib/format';
import type { Icd10Code, OpCase } from '../../types/clinical';
import { ConfirmDialog, toast } from '../../components/ui';

const VITAL_FIELDS: Array<{ key: string; label: string; placeholder: string }> = [
  { key: 'bloodPressure', label: 'Blood Pressure', placeholder: '120/80' },
  { key: 'heartRate', label: 'Heart Rate (bpm)', placeholder: '72' },
  { key: 'temperature', label: 'Temperature (°F/°C)', placeholder: '98.6' },
  { key: 'respiratoryRate', label: 'Resp. Rate (/min)', placeholder: '16' },
  { key: 'oxygenSaturation', label: 'SpO2 (%)', placeholder: '98' },
  { key: 'weight', label: 'Weight (kg)', placeholder: '70' },
  { key: 'height', label: 'Height (cm)', placeholder: '170' },
  { key: 'bmi', label: 'BMI', placeholder: '24.2' },
];

const VITAL_LABELS: Record<string, string> = VITAL_FIELDS.reduce(
  (acc, field) => ({ ...acc, [field.key]: field.label.replace(/\s*\(.*\)$/, '') }),
  {},
);

const FOLLOWUP_BADGE: Record<string, string> = {
  PENDING: 'badge-warning',
  COMPLETED: 'badge-success',
  CANCELLED: 'badge-gray',
};

type RxItemForm = {
  drugName: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions: string;
};

const EMPTY_RX_ITEM: RxItemForm = { drugName: '', dosage: '', frequency: '', duration: '', instructions: '' };

function vitalText(value: unknown) {
  if (value === undefined || value === null || value === '') return '';
  if (typeof value === 'object') return '';
  return String(value);
}

function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
      <AlertCircle className="w-4 h-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

function Card({
  title,
  icon: Icon,
  children,
  actions,
}: {
  title: string;
  icon: typeof Stethoscope;
  children: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <section className="card p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-gray-900 flex items-center gap-2">
          <Icon className="w-4 h-4 text-blue-600" />
          {title}
        </h2>
        {actions}
      </div>
      {children}
    </section>
  );
}

export function OpVisitDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, hasPermission } = useAuth();

  const [opCase, setOpCase] = useState<OpCase | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Visit edit form
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [status, setStatus] = useState<'OPEN' | 'CLOSED'>('OPEN');
  const [vitals, setVitals] = useState<Record<string, string>>({});
  const [isSavingVisit, setIsSavingVisit] = useState(false);

  // Diagnosis form
  const [diagCode, setDiagCode] = useState('');
  const [diagDescription, setDiagDescription] = useState('');
  const [diagType, setDiagType] = useState<'PRIMARY' | 'SECONDARY'>('PRIMARY');
  const [icdQuery, setIcdQuery] = useState('');
  const [icdResults, setIcdResults] = useState<Icd10Code[]>([]);
  const [isSearchingIcd, setIsSearchingIcd] = useState(false);
  const [isSavingDiagnosis, setIsSavingDiagnosis] = useState(false);

  // Clinical note form
  const [noteContent, setNoteContent] = useState('');
  const [isSavingNote, setIsSavingNote] = useState(false);

  // Prescription form
  const [rxNotes, setRxNotes] = useState('');
  const [rxItems, setRxItems] = useState<RxItemForm[]>([{ ...EMPTY_RX_ITEM }]);
  const [isSavingRx, setIsSavingRx] = useState(false);

  // Follow-up form
  const [followUpDate, setFollowUpDate] = useState('');
  const [followUpReason, setFollowUpReason] = useState('');
  const [isSavingFollowUp, setIsSavingFollowUp] = useState(false);
  const [busyFollowUpId, setBusyFollowUpId] = useState<string | null>(null);

  // Visit log form
  const [visitNotes, setVisitNotes] = useState('');
  const [isSavingVisitLog, setIsSavingVisitLog] = useState(false);
  const [deleteDiagnosisId, setDeleteDiagnosisId] = useState<string | null>(null);
  const [isDeletingDiagnosis, setIsDeletingDiagnosis] = useState(false);

  const canEditVisit = hasPermission('clinical.op.create');
  const canManageDiagnosis = hasPermission('clinical.diagnosis.create');
  const canAddPrescription = hasPermission('clinical.prescription.create');
  const canManageFollowUp = hasPermission('clinical.followup.create');

  const applyCase = useCallback((data: OpCase) => {
    setOpCase(data);
    setChiefComplaint(data.chiefComplaint || '');
    setStatus(data.status === 'CLOSED' ? 'CLOSED' : 'OPEN');
    const raw = (data.vitals || {}) as Record<string, unknown>;
    const nextVitals: Record<string, string> = {};
    for (const field of VITAL_FIELDS) {
      nextVitals[field.key] = vitalText(raw[field.key]);
    }
    setVitals(nextVitals);
  }, []);

  const load = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    setPageError(null);
    try {
      const data = await clinicalApi.getById(id);
      applyCase(data);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load OP visit';
      setPageError(/forbidden|permission|\b403\b/i.test(message) ? 'You do not have permission to view this visit.' : message);
    } finally {
      setIsLoading(false);
    }
  }, [id, applyCase]);

  useEffect(() => {
    load();
  }, [load]);

  // ICD-10 lookup, only when the user can add diagnoses
  useEffect(() => {
    if (!canManageDiagnosis) return;
    const q = icdQuery.trim();
    if (q.length < 2) {
      setIcdResults([]);
      return;
    }
    let cancelled = false;
    setIsSearchingIcd(true);
    const timer = window.setTimeout(() => {
      clinicalApi
        .searchIcd10(q, 8)
        .then((rows) => {
          if (!cancelled) setIcdResults(rows);
        })
        .catch(() => {
          if (!cancelled) setIcdResults([]);
        })
        .finally(() => {
          if (!cancelled) setIsSearchingIcd(false);
        });
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [icdQuery, canManageDiagnosis]);

  const runAction = async (action: () => Promise<unknown>, successMessage: string) => {
    setActionError(null);
    setNotice(null);
    try {
      await action();
      await load();
      setNotice(successMessage);
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Action failed';
      setActionError(/forbidden|permission|\b403\b/i.test(message) ? 'You do not have permission to do this action.' : message);
      return false;
    }
  };

  const handleSaveVisit = async () => {
    if (!id || !opCase) return;
    setIsSavingVisit(true);
    setActionError(null);
    setNotice(null);
    try {
      const existingVitals =
        opCase.vitals && typeof opCase.vitals === 'object' ? { ...(opCase.vitals as Record<string, unknown>) } : {};
      const nextVitals: Record<string, unknown> = { ...existingVitals };
      for (const field of VITAL_FIELDS) {
        const value = (vitals[field.key] || '').trim();
        if (value) nextVitals[field.key] = value;
        else delete nextVitals[field.key];
      }
      await clinicalApi.update(id, {
        chiefComplaint: chiefComplaint.trim(),
        vitals: nextVitals,
        status,
      });
      await load();
      setNotice('Visit details saved.');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to save visit';
      setActionError(/forbidden|permission|\b403\b/i.test(message) ? 'You do not have permission to edit this visit.' : message);
    } finally {
      setIsSavingVisit(false);
    }
  };

  const handleAddDiagnosis = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    if (!diagDescription.trim()) {
      setActionError('Diagnosis description is required.');
      return;
    }
    setIsSavingDiagnosis(true);
    const ok = await runAction(
      () =>
        clinicalApi.addDiagnosis(id, {
          code: diagCode.trim() || undefined,
          description: diagDescription.trim(),
          type: diagType,
        }),
      'Diagnosis added.',
    );
    if (ok) {
      setDiagCode('');
      setDiagDescription('');
      setDiagType('PRIMARY');
      setIcdQuery('');
      setIcdResults([]);
    }
    setIsSavingDiagnosis(false);
  };

  const handleDeleteDiagnosis = (diagnosisId: string) => {
    setDeleteDiagnosisId(diagnosisId);
  };

  const confirmDeleteDiagnosis = async () => {
    if (!deleteDiagnosisId) return;
    setIsDeletingDiagnosis(true);
    setActionError(null);
    setNotice(null);
    try {
      await clinicalApi.deleteDiagnosis(deleteDiagnosisId);
      setDeleteDiagnosisId(null);
      await load();
      toast.success('Diagnosis removed');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to remove diagnosis';
      setActionError(msg);
      toast.error('Remove failed', msg);
    } finally {
      setIsDeletingDiagnosis(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    if (!noteContent.trim()) {
      setActionError('Note text is required.');
      return;
    }
    setIsSavingNote(true);
    const ok = await runAction(() => clinicalApi.addClinicalNote(id, { content: noteContent.trim() }), 'Clinical note added.');
    if (ok) setNoteContent('');
    setIsSavingNote(false);
  };

  const updateRxItem = (index: number, key: keyof RxItemForm, value: string) => {
    setRxItems((rows) => rows.map((row, i) => (i === index ? { ...row, [key]: value } : row)));
  };

  const handleAddPrescription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    const items = rxItems
      .map((row) => ({
        drugName: row.drugName.trim(),
        dosage: row.dosage.trim() || undefined,
        frequency: row.frequency.trim() || undefined,
        duration: row.duration.trim() || undefined,
        instructions: row.instructions.trim() || undefined,
      }))
      .filter((row) => row.drugName);
    if (items.length === 0) {
      setActionError('Add at least one drug name.');
      return;
    }
    setIsSavingRx(true);
    const ok = await runAction(
      () => clinicalApi.addPrescription(id, { notes: rxNotes.trim() || undefined, items }),
      'Prescription added.',
    );
    if (ok) {
      setRxItems([{ ...EMPTY_RX_ITEM }]);
      setRxNotes('');
    }
    setIsSavingRx(false);
  };

  const handleAddFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    if (!followUpDate) {
      setActionError('Follow-up date is required.');
      return;
    }
    setIsSavingFollowUp(true);
    const ok = await runAction(
      () => clinicalApi.addFollowUp(id, { dueDate: followUpDate, reason: followUpReason.trim() || undefined }),
      'Follow-up added.',
    );
    if (ok) {
      setFollowUpDate('');
      setFollowUpReason('');
    }
    setIsSavingFollowUp(false);
  };

  const handleUpdateFollowUp = async (followUpId: string, nextStatus: 'COMPLETED' | 'CANCELLED') => {
    setBusyFollowUpId(followUpId);
    await runAction(
      () => clinicalApi.updateFollowUp(followUpId, { status: nextStatus }),
      nextStatus === 'COMPLETED' ? 'Follow-up marked completed.' : 'Follow-up cancelled.',
    );
    setBusyFollowUpId(null);
  };

  const handleAddVisitLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    if (!visitNotes.trim()) {
      setActionError('Visit note is required.');
      return;
    }
    setIsSavingVisitLog(true);
    const ok = await runAction(() => clinicalApi.addVisit(id, { notes: visitNotes.trim() }), 'Visit entry added.');
    if (ok) setVisitNotes('');
    setIsSavingVisitLog(false);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
      </div>
    );
  }

  if (pageError || !opCase) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-700 flex items-center gap-2">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{pageError || 'OP visit not found'}</span>
          <Link to="/patients" className="ml-4 text-blue-600 hover:text-blue-500">
            Back to patients
          </Link>
        </div>
      </div>
    );
  }

  const patient = opCase.patient;
  const canOpenReceipt = user ? canAccessPath(`/patients/op-receipt/${opCase.id}`, user.roles, user.staffType, user.permissions) : false;
  const diagnoses = opCase.diagnoses || [];
  const clinicalNotes = opCase.notes || [];
  const prescriptions = opCase.prescriptions || [];
  const followUps = opCase.followUps || [];
  const visitLog = opCase.visits || [];
  const rawVitals = (opCase.vitals || {}) as Record<string, unknown>;
  const vitalEntries = Object.entries(rawVitals).filter(
    ([key, value]) =>
      key !== 'paymentMethod' && value !== undefined && value !== null && value !== '' && typeof value !== 'object',
  );

  return (
    <div className="space-y-5">
      {/* Screen view */}
      <div className="space-y-5 print:hidden">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="p-2 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-600"
              aria-label="Go back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold text-gray-900">{patient?.name || 'Patient'}</h1>
                {patient?.patientNumber && (
                  <span className="font-mono text-sm text-gray-500 bg-gray-100 rounded-lg px-2 py-1">
                    {patient.patientNumber}
                  </span>
                )}
                <span className={opCase.status === 'CLOSED' ? 'badge-gray' : 'badge-info'}>
                  {opCase.status === 'CLOSED' ? 'Closed' : 'Open'}
                </span>
              </div>
              <p className="text-sm text-gray-500 mt-1">
                OP visit · {formatDateTime(opCase.createdAt)}
                {' · '}
                {opCase.provider?.name ? `Dr. ${opCase.provider.name.replace(/^Dr\.?\s*/i, '')}` : 'Doctor not assigned'}
                {opCase.invoiceNumber ? ` · Invoice ${opCase.invoiceNumber}` : ''}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 ml-11">
            <button type="button" onClick={() => window.print()} className="btn-secondary text-xs font-semibold py-1.5 px-3">
              <Printer className="w-3.5 h-3.5 mr-1" />
              Print
            </button>
            {canOpenReceipt && (
              <Link to={`/patients/op-receipt/${opCase.id}`} className="btn-secondary text-xs font-semibold py-1.5 px-3">
                <ExternalLink className="w-3.5 h-3.5 mr-1" />
                Receipt
              </Link>
            )}
            {opCase.patientId && (
              <>
                <Link
                  to={`/patients/${opCase.patientId}/history?tab=visits`}
                  className="btn-secondary text-xs font-semibold py-1.5 px-3"
                >
                  <History className="w-3.5 h-3.5 mr-1" />
                  Full history
                </Link>
                <Link to={`/patients/${opCase.patientId}`} className="btn-outline text-xs font-semibold py-1.5 px-3">
                  Patient profile
                </Link>
              </>
            )}
          </div>
        </div>

        {notice && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
            <CheckCircle className="w-4 h-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}
        {actionError && <ErrorBanner message={actionError} />}

        {/* Visit summary / edit */}
        <Card
          title="Visit details"
          icon={Stethoscope}
          actions={
            canEditVisit ? (
              <button
                type="button"
                onClick={handleSaveVisit}
                disabled={isSavingVisit}
                className="btn-primary text-xs font-semibold py-1.5 px-3"
              >
                {isSavingVisit ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <CheckCircle className="w-3.5 h-3.5 mr-1" />}
                Save changes
              </button>
            ) : undefined
          }
        >
          {canEditVisit ? (
            <div className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="chiefComplaint" className="label">
                    Chief complaint
                  </label>
                  <textarea
                    id="chiefComplaint"
                    className="input"
                    rows={2}
                    value={chiefComplaint}
                    onChange={(e) => setChiefComplaint(e.target.value)}
                    placeholder="Main reason for this visit"
                  />
                </div>
                <div>
                  <label htmlFor="visitStatus" className="label">
                    Visit status
                  </label>
                  <select
                    id="visitStatus"
                    className="input"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as 'OPEN' | 'CLOSED')}
                  >
                    <option value="OPEN">Open</option>
                    <option value="CLOSED">Closed</option>
                  </select>
                  <p className="text-xs text-gray-500 mt-1">Close the visit after the consultation is complete.</p>
                </div>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1.5">Vitals</p>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                  {VITAL_FIELDS.map((field) => (
                    <div key={field.key}>
                      <label htmlFor={`vital-${field.key}`} className="label">
                        {field.label}
                      </label>
                      <input
                        id={`vital-${field.key}`}
                        type="text"
                        className="input"
                        placeholder={field.placeholder}
                        value={vitals[field.key] || ''}
                        onChange={(e) => setVitals((prev) => ({ ...prev, [field.key]: e.target.value }))}
                      />
                    </div>
                  ))}
                </div>
              </div>
              <p className="text-xs text-gray-500">Changes to this visit are recorded in the audit log.</p>
            </div>
          ) : (
            <div className="space-y-2 text-sm">
              <p><span className="text-gray-500">Chief complaint:</span> {opCase.chiefComplaint || 'Not recorded'}</p>
              <p><span className="text-gray-500">Status:</span> {opCase.status === 'CLOSED' ? 'Closed' : 'Open'}</p>
              {vitalEntries.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {vitalEntries.map(([key, value]) => (
                    <span key={key} className="text-xs bg-gray-50 border border-gray-200 rounded-lg px-2 py-1 text-gray-700">
                      <span className="text-gray-500">{VITAL_LABELS[key] || key.replace(/([a-z])([A-Z])/g, '$1 $2')}:</span> {String(value)}
                    </span>
                  ))}
                </div>
              )}
              {opCase.paymentMethod && (
                <p><span className="text-gray-500">Payment method:</span> {opCase.paymentMethod.replace(/_/g, ' ')}</p>
              )}
            </div>
          )}
        </Card>

        {/* Diagnoses */}
        <Card title={`Diagnoses (${diagnoses.length})`} icon={ClipboardList}>
          {diagnoses.length === 0 ? (
            <p className="text-sm text-gray-500 italic">No diagnoses recorded.</p>
          ) : (
            <ul className="space-y-2">
              {diagnoses.map((d) => (
                <li key={d.id} className="flex items-start justify-between gap-3 rounded-lg border border-gray-200 px-3 py-2">
                  <div className="text-sm">
                    {d.code && <span className="font-mono text-xs text-gray-500 mr-2">{d.code}</span>}
                    <span className="text-gray-900">{d.description}</span>
                    <span className="ml-2 text-[11px] text-gray-400 uppercase">{d.type}</span>
                  </div>
                  {canManageDiagnosis && (
                    <button
                      type="button"
                      onClick={() => handleDeleteDiagnosis(d.id)}
                      className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50"
                      aria-label={`Remove diagnosis ${d.description}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}

          {canManageDiagnosis && (
            <form onSubmit={handleAddDiagnosis} className="border-t border-gray-100 pt-3 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Add diagnosis</p>
              <div className="relative">
                <label htmlFor="icdSearch" className="label">
                  Search ICD-10 (optional)
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="icdSearch"
                    type="text"
                    className="input pl-9"
                    placeholder="Search by code or description, for example J00"
                    value={icdQuery}
                    onChange={(e) => setIcdQuery(e.target.value)}
                  />
                  {isSearchingIcd && (
                    <Loader2 className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2 animate-spin" />
                  )}
                </div>
                {icdResults.length > 0 && (
                  <div className="absolute z-20 left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-56 overflow-y-auto">
                    {icdResults.map((row) => (
                      <button
                        key={`${row.code}-${row.description}`}
                        type="button"
                        className="w-full text-left px-3 py-2 text-xs hover:bg-blue-50 flex items-start gap-2"
                        onClick={() => {
                          setDiagCode(row.code);
                          setDiagDescription(row.description);
                          setIcdQuery('');
                          setIcdResults([]);
                        }}
                      >
                        <span className="font-mono font-semibold text-blue-700 shrink-0">{row.code}</span>
                        <span className="text-gray-700">{row.description}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
                <div>
                  <label htmlFor="diagCode" className="label">Code</label>
                  <input
                    id="diagCode"
                    className="input font-mono"
                    placeholder="e.g. J00"
                    value={diagCode}
                    onChange={(e) => setDiagCode(e.target.value)}
                  />
                </div>
                <div className="md:col-span-2">
                  <label htmlFor="diagDescription" className="label">Description *</label>
                  <input
                    id="diagDescription"
                    className="input"
                    placeholder="Diagnosis description"
                    value={diagDescription}
                    onChange={(e) => setDiagDescription(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="diagType" className="label">Type</label>
                  <select
                    id="diagType"
                    className="input"
                    value={diagType}
                    onChange={(e) => setDiagType(e.target.value as 'PRIMARY' | 'SECONDARY')}
                  >
                    <option value="PRIMARY">Primary</option>
                    <option value="SECONDARY">Secondary</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end">
                <button type="submit" disabled={isSavingDiagnosis} className="btn-secondary text-xs font-semibold py-1.5 px-3">
                  {isSavingDiagnosis ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Plus className="w-3.5 h-3.5 mr-1" />}
                  Add diagnosis
                </button>
              </div>
            </form>
          )}
        </Card>

        {/* Clinical notes */}
        <Card title={`Clinical notes (${clinicalNotes.length})`} icon={FileText}>
          {clinicalNotes.length === 0 ? (
            <p className="text-sm text-gray-500 italic">No clinical notes recorded.</p>
          ) : (
            <div className="space-y-2">
              {clinicalNotes.map((note) => (
                <div key={note.id} className="rounded-lg bg-slate-50 border border-slate-100 p-3">
                  <p className="text-sm text-slate-800 whitespace-pre-wrap">{note.content}</p>
                  <p className="text-[11px] text-gray-400 mt-1">{formatDateTime(note.createdAt)}</p>
                </div>
              ))}
            </div>
          )}
          {canEditVisit && (
            <form onSubmit={handleAddNote} className="border-t border-gray-100 pt-3 space-y-2">
              <label htmlFor="clinicalNote" className="label">Add clinical note</label>
              <textarea
                id="clinicalNote"
                className="input"
                rows={2}
                placeholder="Write the clinical note"
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
              />
              <div className="flex justify-end">
                <button type="submit" disabled={isSavingNote} className="btn-secondary text-xs font-semibold py-1.5 px-3">
                  {isSavingNote ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Plus className="w-3.5 h-3.5 mr-1" />}
                  Add note
                </button>
              </div>
            </form>
          )}
        </Card>

        {/* Prescriptions */}
        <Card title={`Prescriptions (${prescriptions.length})`} icon={Pill}>
          {prescriptions.length === 0 ? (
            <p className="text-sm text-gray-500 italic">No prescriptions recorded.</p>
          ) : (
            <div className="space-y-3">
              {prescriptions.map((prescription) => (
                <div key={prescription.id} className="rounded-lg border border-gray-200 p-3">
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
                            <td className="py-1.5 pr-3 font-medium text-gray-900">{item.drugName}</td>
                            <td className="py-1.5 pr-3 text-gray-700">{item.dosage || '—'}</td>
                            <td className="py-1.5 pr-3 text-gray-700">{item.frequency || '—'}</td>
                            <td className="py-1.5 pr-3 text-gray-700">{item.duration || '—'}</td>
                            <td className="py-1.5 text-gray-700">{item.instructions || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="text-[11px] text-gray-400 mt-2">{formatDateTime(prescription.createdAt)}</p>
                </div>
              ))}
            </div>
          )}

          {canAddPrescription && (
            <form onSubmit={handleAddPrescription} className="border-t border-gray-100 pt-3 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Add prescription</p>
              <div className="space-y-2">
                {rxItems.map((row, index) => (
                  <div key={index} className="grid grid-cols-2 md:grid-cols-6 gap-2 items-end">
                    <div className="col-span-2 md:col-span-1">
                      <label className="label" htmlFor={`rx-drug-${index}`}>Drug *</label>
                      <input
                        id={`rx-drug-${index}`}
                        className="input"
                        placeholder="Drug name"
                        value={row.drugName}
                        onChange={(e) => updateRxItem(index, 'drugName', e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="label" htmlFor={`rx-dosage-${index}`}>Dosage</label>
                      <input
                        id={`rx-dosage-${index}`}
                        className="input"
                        placeholder="500 mg"
                        value={row.dosage}
                        onChange={(e) => updateRxItem(index, 'dosage', e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="label" htmlFor={`rx-frequency-${index}`}>Frequency</label>
                      <input
                        id={`rx-frequency-${index}`}
                        className="input"
                        placeholder="1-0-1"
                        value={row.frequency}
                        onChange={(e) => updateRxItem(index, 'frequency', e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="label" htmlFor={`rx-duration-${index}`}>Duration</label>
                      <input
                        id={`rx-duration-${index}`}
                        className="input"
                        placeholder="5 days"
                        value={row.duration}
                        onChange={(e) => updateRxItem(index, 'duration', e.target.value)}
                      />
                    </div>
                    <div className="md:col-span-2 flex items-end gap-1">
                      <div className="flex-1">
                        <label className="label" htmlFor={`rx-instructions-${index}`}>Instructions</label>
                        <input
                          id={`rx-instructions-${index}`}
                          className="input"
                          placeholder="After food"
                          value={row.instructions}
                          onChange={(e) => updateRxItem(index, 'instructions', e.target.value)}
                        />
                      </div>
                      {rxItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setRxItems((rows) => rows.filter((_, i) => i !== index))}
                          className="p-2 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50"
                          aria-label="Remove drug row"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setRxItems((rows) => [...rows, { ...EMPTY_RX_ITEM }])}
                className="text-xs font-medium text-blue-600 hover:underline inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Add another drug
              </button>
              <div>
                <label htmlFor="rxNotes" className="label">Prescription notes</label>
                <input
                  id="rxNotes"
                  className="input"
                  placeholder="Optional notes for the prescription"
                  value={rxNotes}
                  onChange={(e) => setRxNotes(e.target.value)}
                />
              </div>
              <div className="flex justify-end">
                <button type="submit" disabled={isSavingRx} className="btn-secondary text-xs font-semibold py-1.5 px-3">
                  {isSavingRx ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Plus className="w-3.5 h-3.5 mr-1" />}
                  Add prescription
                </button>
              </div>
            </form>
          )}
        </Card>

        {/* Follow-ups */}
        <Card title={`Follow-ups (${followUps.length})`} icon={Calendar}>
          {followUps.length === 0 ? (
            <p className="text-sm text-gray-500 italic">No follow-ups planned.</p>
          ) : (
            <ul className="space-y-2">
              {followUps.map((followUp) => (
                <li
                  key={followUp.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-gray-200 px-3 py-2"
                >
                  <div className="text-sm">
                    <span className="font-medium text-gray-900">{formatDate(followUp.dueDate)}</span>
                    <span className={`${FOLLOWUP_BADGE[followUp.status] || 'badge-gray'} ml-2`}>
                      {followUp.status.charAt(0) + followUp.status.slice(1).toLowerCase()}
                    </span>
                    {followUp.reason && <span className="block text-xs text-gray-600 mt-0.5">{followUp.reason}</span>}
                  </div>
                  {canManageFollowUp && followUp.status === 'PENDING' && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busyFollowUpId === followUp.id}
                        onClick={() => handleUpdateFollowUp(followUp.id, 'COMPLETED')}
                        className="btn-secondary text-xs py-1 px-2.5"
                      >
                        Mark completed
                      </button>
                      <button
                        type="button"
                        disabled={busyFollowUpId === followUp.id}
                        onClick={() => handleUpdateFollowUp(followUp.id, 'CANCELLED')}
                        className="btn-ghost text-xs py-1 px-2.5"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
          {canManageFollowUp && (
            <form onSubmit={handleAddFollowUp} className="border-t border-gray-100 pt-3 flex flex-wrap items-end gap-2">
              <div>
                <label htmlFor="followUpDate" className="label">Follow-up date *</label>
                <input
                  id="followUpDate"
                  type="date"
                  className="input"
                  value={followUpDate}
                  onChange={(e) => setFollowUpDate(e.target.value)}
                  required
                />
              </div>
              <div className="flex-1 min-w-[180px]">
                <label htmlFor="followUpReason" className="label">Reason</label>
                <input
                  id="followUpReason"
                  className="input"
                  placeholder="Review after 2 weeks"
                  value={followUpReason}
                  onChange={(e) => setFollowUpReason(e.target.value)}
                />
              </div>
              <button type="submit" disabled={isSavingFollowUp} className="btn-secondary text-xs font-semibold py-2 px-3">
                {isSavingFollowUp ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Plus className="w-3.5 h-3.5 mr-1" />}
                Add follow-up
              </button>
            </form>
          )}
        </Card>

        {/* Visit log */}
        <Card title={`Visit log (${visitLog.length})`} icon={Activity}>
          {visitLog.length === 0 ? (
            <p className="text-sm text-gray-500 italic">No visit entries recorded.</p>
          ) : (
            <ul className="space-y-2">
              {visitLog.map((visit) => (
                <li key={visit.id} className="text-sm rounded-lg border border-gray-200 px-3 py-2">
                  <span className="text-xs text-gray-500 block">{formatDateTime(visit.visitedAt)}</span>
                  <span className="text-gray-800 whitespace-pre-wrap">{visit.notes || '—'}</span>
                </li>
              ))}
            </ul>
          )}
          {canEditVisit && (
            <form onSubmit={handleAddVisitLog} className="border-t border-gray-100 pt-3 space-y-2">
              <label htmlFor="visitNote" className="label">Add visit log entry</label>
              <textarea
                id="visitNote"
                className="input"
                rows={2}
                placeholder="What happened in this visit?"
                value={visitNotes}
                onChange={(e) => setVisitNotes(e.target.value)}
              />
              <div className="flex justify-end">
                <button type="submit" disabled={isSavingVisitLog} className="btn-secondary text-xs font-semibold py-1.5 px-3">
                  {isSavingVisitLog ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Plus className="w-3.5 h-3.5 mr-1" />}
                  Add visit entry
                </button>
              </div>
            </form>
          )}
        </Card>
      </div>

      {/* Print view: clean, read-only summary */}
      <article className="hidden print:block text-gray-900 text-sm space-y-5">
        <header className="border-b border-gray-300 pb-3">
          <h1 className="text-xl font-bold">OP Visit Record</h1>
          <p className="text-sm mt-1">
            <span className="font-semibold">{patient?.name || 'Patient'}</span>
            {patient?.patientNumber ? ` · ${patient.patientNumber}` : ''}
          </p>
          <p className="text-xs text-gray-600 mt-1">
            Visit: {formatDateTime(opCase.createdAt)}
            {' · '}
            Doctor: {opCase.provider?.name ? `Dr. ${opCase.provider.name.replace(/^Dr\.?\s*/i, '')}` : 'Not assigned'}
            {' · '}
            Status: {opCase.status === 'CLOSED' ? 'Closed' : 'Open'}
            {opCase.invoiceNumber ? ` · Invoice: ${opCase.invoiceNumber}` : ''}
            {opCase.paymentMethod ? ` · Payment: ${opCase.paymentMethod.replace(/_/g, ' ')}` : ''}
          </p>
        </header>

        <section>
          <h2 className="font-semibold text-sm uppercase tracking-wide text-gray-700 mb-1">Chief complaint</h2>
          <p className="whitespace-pre-wrap">{opCase.chiefComplaint || 'Not recorded'}</p>
        </section>

        {vitalEntries.length > 0 && (
          <section>
            <h2 className="font-semibold text-sm uppercase tracking-wide text-gray-700 mb-1">Vitals</h2>
            <p>
              {vitalEntries
                .map(([key, value]) => `${VITAL_LABELS[key] || key.replace(/([a-z])([A-Z])/g, '$1 $2')}: ${String(value)}`)
                .join('  ·  ')}
            </p>
          </section>
        )}

        <section>
          <h2 className="font-semibold text-sm uppercase tracking-wide text-gray-700 mb-1">Diagnoses</h2>
          {diagnoses.length === 0 ? (
            <p className="text-gray-500">None recorded</p>
          ) : (
            <ul className="list-disc pl-5 space-y-0.5">
              {diagnoses.map((d) => (
                <li key={d.id}>
                  {d.code ? `${d.code} — ` : ''}
                  {d.description} ({d.type.toLowerCase()})
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h2 className="font-semibold text-sm uppercase tracking-wide text-gray-700 mb-1">Clinical notes</h2>
          {clinicalNotes.length === 0 ? (
            <p className="text-gray-500">None recorded</p>
          ) : (
            <div className="space-y-1.5">
              {clinicalNotes.map((note) => (
                <p key={note.id} className="whitespace-pre-wrap">
                  {note.content} <span className="text-xs text-gray-500">({formatDateTime(note.createdAt)})</span>
                </p>
              ))}
            </div>
          )}
        </section>

        <section>
          <h2 className="font-semibold text-sm uppercase tracking-wide text-gray-700 mb-1">Prescriptions</h2>
          {prescriptions.length === 0 ? (
            <p className="text-gray-500">None recorded</p>
          ) : (
            <div className="space-y-2">
              {prescriptions.map((prescription) => (
                <div key={prescription.id}>
                  <table className="w-full text-xs border-collapse" style={{ border: '1px solid #d1d5db' }}>
                    <thead>
                      <tr>
                        <th className="text-left p-1 border border-gray-300">Drug</th>
                        <th className="text-left p-1 border border-gray-300">Dosage</th>
                        <th className="text-left p-1 border border-gray-300">Frequency</th>
                        <th className="text-left p-1 border border-gray-300">Duration</th>
                        <th className="text-left p-1 border border-gray-300">Instructions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(prescription.items || []).map((item) => (
                        <tr key={item.id}>
                          <td className="p-1 border border-gray-300 font-medium">{item.drugName}</td>
                          <td className="p-1 border border-gray-300">{item.dosage || '—'}</td>
                          <td className="p-1 border border-gray-300">{item.frequency || '—'}</td>
                          <td className="p-1 border border-gray-300">{item.duration || '—'}</td>
                          <td className="p-1 border border-gray-300">{item.instructions || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {prescription.notes && <p className="text-xs mt-1">{prescription.notes}</p>}
                </div>
              ))}
            </div>
          )}
        </section>

        <section>
          <h2 className="font-semibold text-sm uppercase tracking-wide text-gray-700 mb-1">Follow-ups</h2>
          {followUps.length === 0 ? (
            <p className="text-gray-500">None planned</p>
          ) : (
            <ul className="list-disc pl-5 space-y-0.5">
              {followUps.map((followUp) => (
                <li key={followUp.id}>
                  {formatDate(followUp.dueDate)} — {followUp.status.toLowerCase()}
                  {followUp.reason ? ` — ${followUp.reason}` : ''}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h2 className="font-semibold text-sm uppercase tracking-wide text-gray-700 mb-1">Visit log</h2>
          {visitLog.length === 0 ? (
            <p className="text-gray-500">None recorded</p>
          ) : (
            <div className="space-y-1">
              {visitLog.map((visit) => (
                <p key={visit.id}>
                  <span className="text-xs text-gray-600">{formatDateTime(visit.visitedAt)}</span> — {visit.notes || '—'}
                </p>
              ))}
            </div>
          )}
        </section>

        <footer className="pt-6 flex justify-end">
          <div className="text-center">
            <div className="w-44 border-t border-gray-400 mb-1" />
            <p className="text-xs text-gray-600">Doctor signature</p>
          </div>
        </footer>
      </article>

      <ConfirmDialog
        open={Boolean(deleteDiagnosisId)}
        onClose={() => setDeleteDiagnosisId(null)}
        onConfirm={() => void confirmDeleteDiagnosis()}
        variant="danger"
        loading={isDeletingDiagnosis}
        title="Remove diagnosis?"
        description="This diagnosis entry will be removed from this OP visit."
        confirmLabel="Remove"
      />
    </div>
  );
}
