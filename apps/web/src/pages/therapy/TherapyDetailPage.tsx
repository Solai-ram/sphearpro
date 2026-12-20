import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { AlertCircle, Loader2, Plus, Mic, Square, Calendar, Clock, Stethoscope, IndianRupee } from 'lucide-react';
import { therapyApi } from '../../services/therapy';
import { billingApi } from '../../services/billing';
import { formatDate as formatCalendarDate } from '../../lib/format';
import type { Invoice } from '../../types/billing';
import type { TherapyCase, TherapyPackage, AttendanceStatus, TherapyNote } from '../../types/therapy';
import { useAuth } from '../../auth/AuthContext';
import { CaseSoapGoalsPanel } from '../../components/therapy/CaseSoapGoalsPanel';
import {
  CardSkeleton,
  ConfirmDialog,
  EmptyState,
  PageHeader,
  StatusBadge,
  Tabs,
  inferStatusTone,
  toast,
} from '../../components/ui';

type Tab = 'sessions' | 'goals' | 'packages' | 'notes' | 'progress' | 'ai';

const SESSION_BADGE: Record<string, string> = {
  SCHEDULED: 'badge-info',
  COMPLETED: 'badge-success',
  CANCELLED: 'badge-danger',
  RESCHEDULED: 'badge-warning',
  NO_SHOW: 'badge-gray',
};

const SOAP_FIELDS: Array<{ key: keyof TherapyNote; label: string }> = [
  { key: 'subjective', label: 'Subjective' },
  { key: 'objective', label: 'Objective' },
  { key: 'activities', label: 'Activities' },
  { key: 'observations', label: 'Observations' },
  { key: 'progress', label: 'Progress' },
  { key: 'challenges', label: 'Challenges' },
  { key: 'nextPlan', label: 'Next plan' },
];

function formatDate(value: string) {
  return new Date(value).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

function doctorLabel(name?: string) {
  if (!name) return 'Doctor';
  return `Dr. ${name.replace(/^Dr\.?\s*/i, '')}`;
}

function authorRole(staffType?: string) {
  if (staffType === 'DOCTOR') return 'Doctor';
  return staffType || 'Staff';
}

export function TherapyDetailPage() {
  const { user } = useAuth();
  const isDoctorOnly = user?.staffType === 'DOCTOR' && !(user.roles || []).includes('ADMIN');
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const [therapyCase, setTherapyCase] = useState<TherapyCase | null>(null);
  const [packages, setPackages] = useState<TherapyPackage[]>([]);
  const [patientInvoices, setPatientInvoices] = useState<Invoice[]>([]);
  const [tab, setTab] = useState<Tab>((searchParams.get('tab') as Tab) || 'sessions');
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [packageId, setPackageId] = useState('');
  const [noteSessionId, setNoteSessionId] = useState(searchParams.get('sessionId') || '');
  const [note, setNote] = useState<Partial<TherapyNote>>({});
  const [metric, setMetric] = useState({ metric: '', value: '', note: '' });
  const [reschedule, setReschedule] = useState({ sessionId: '', scheduledAt: '' });
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [savingNote, setSavingNote] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'COMPLETE' | 'DISCONTINUE' | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const reload = async () => {
    if (!id) return;
    const data = await therapyApi.getCase(id);
    setTherapyCase(data);
    return data;
  };

  useEffect(() => {
    if (isDoctorOnly) return;
    const load = async () => {
      if (!id) return;
      setIsLoading(true);
      try {
        const [data, catalog] = await Promise.all([therapyApi.getCase(id), therapyApi.getPackages()]);
        setTherapyCase(data);
        setPackages(catalog.data);
        if (data.patientId) {
          billingApi
            .getInvoices({ patientId: data.patientId, limit: 20 })
            .then((invRes) => setPatientInvoices(invRes.data || []))
            .catch(() => setPatientInvoices([]));
        }
        const pendingId = searchParams.get('sessionId')
          || data.pendingDoctorNotes?.[0]?.sessionId
          || '';
        if (pendingId) setNoteSessionId(pendingId);
        if (searchParams.get('tab') === 'notes') setTab('notes');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load case');
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, [id, isDoctorOnly]);

  const selectTab = (next: Tab, sessionId?: string) => {
    const nextSessionId = sessionId ?? noteSessionId;
    setTab(next);
    if (sessionId) setNoteSessionId(sessionId);
    const params = new URLSearchParams(searchParams);
    params.set('tab', next);
    if (nextSessionId) params.set('sessionId', nextSessionId);
    else params.delete('sessionId');
    setSearchParams(params, { replace: true });
  };

  const handleAssign = async () => {
    if (!id || !packageId) return;
    try {
      await therapyApi.assignPackage(id, { packageId });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to assign package');
    }
  };

  const handleAttendance = async (sessionId: string, status: AttendanceStatus) => {
    try {
      setError(null);
      setMessage(null);
      const updated = await therapyApi.markAttendance(sessionId, status);
      await reload();
      if (updated.noteRequired) {
        selectTab('notes', sessionId);
        setMessage('Session completed. Please add the attending doctor’s SOAP note below.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to mark attendance');
    }
  };

  const handleNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteSessionId) return;
    setSavingNote(true);
    setError(null);
    setMessage(null);
    try {
      await therapyApi.addNote(noteSessionId, note);
      setNote({});
      setMessage('Session note saved. Other doctors can see it on this case.');
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save note');
    } finally {
      setSavingNote(false);
    }
  };

  const startRecording = async () => {
    if (!noteSessionId) {
      setError('Select a completed session before recording a voice note');
      return;
    }
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const recorder = new MediaRecorder(stream);
    chunksRef.current = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunksRef.current.push(event.data);
    };
    recorder.onstop = async () => {
      stream.getTracks().forEach((track) => track.stop());
      const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
      setIsTranscribing(true);
      try {
        await therapyApi.addVoiceNote(noteSessionId, blob);
        await reload();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Voice transcription failed');
      } finally {
        setIsTranscribing(false);
      }
    };
    mediaRecorderRef.current = recorder;
    recorder.start();
    setIsRecording(true);
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
    setIsRecording(false);
  };

  const completedSessions = useMemo(
    () => (therapyCase?.sessions || []).filter((session) => session.status === 'COMPLETED'),
    [therapyCase],
  );

  const noteHistory = useMemo(() => {
    const rows: Array<{ sessionId: string; scheduledAt: string; doctorName?: string; note: TherapyNote }> = [];
    for (const session of therapyCase?.sessions || []) {
      for (const n of session.notes || []) {
        rows.push({
          sessionId: session.id,
          scheduledAt: session.scheduledAt,
          doctorName: session.doctor?.name,
          note: n,
        });
      }
    }
    return rows.sort(
      (a, b) => new Date(b.note.createdAt).getTime() - new Date(a.note.createdAt).getTime(),
    );
  }, [therapyCase]);

  const doctorNames = useMemo(() => {
    if (!therapyCase) return [];
    const set = new Set<string>();
    if (therapyCase.therapist?.name) set.add(therapyCase.therapist.name);
    (therapyCase.sessions || []).forEach((s) => {
      if (s.doctor?.name) set.add(s.doctor.name);
      if (s.therapist?.name) set.add(s.therapist.name);
    });
    return Array.from(set).map(doctorLabel);
  }, [therapyCase]);

  if (isDoctorOnly) {
    return <Navigate to="/doctor/sessions" replace />;
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <CardSkeleton rows={3} />
        <CardSkeleton rows={6} />
      </div>
    );
  }
  if (!therapyCase) {
    return (
      <EmptyState
        icon={<Stethoscope className="w-5 h-5" />}
        title="Therapy case not found"
        description="This therapy case may have been removed or you do not have access."
        action={<Link to="/therapy" className="btn-secondary">Back to therapy cases</Link>}
      />
    );
  }

  const pending = therapyCase.pendingDoctorNotes || [];

  const tabItems = [
    { id: 'sessions' as const, label: 'Sessions' },
    { id: 'goals' as const, label: 'Goals & Summary' },
    { id: 'packages' as const, label: 'Packages' },
    { id: 'notes' as const, label: 'Notes', count: pending.length > 0 ? pending.length : undefined },
    { id: 'progress' as const, label: 'Progress' },
    { id: 'ai' as const, label: 'AI Summary' },
  ];

  const handleConfirmStatus = async () => {
    if (!id || !confirmAction) return;
    setUpdatingStatus(true);
    try {
      const nextStatus = confirmAction === 'COMPLETE' ? 'COMPLETED' : 'DISCONTINUED';
      await therapyApi.updateCase(id, { status: nextStatus });
      toast.success(
        confirmAction === 'COMPLETE'
          ? 'Therapy case marked completed.'
          : 'Therapy case discontinued.',
      );
      setConfirmAction(null);
      await reload();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : confirmAction === 'COMPLETE'
            ? 'Failed to complete case'
            : 'Failed to discontinue case',
      );
    } finally {
      setUpdatingStatus(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={therapyCase.title}
        subtitle={`${therapyCase.patient?.name || 'Patient'} · ${
          doctorNames.length > 0
            ? doctorNames.join(', ')
            : therapyCase.therapist?.name
              ? doctorLabel(therapyCase.therapist.name)
              : 'Doctor'
        }`}
        backTo="/therapy"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone={inferStatusTone(therapyCase.status)}>
              {therapyCase.status}
            </StatusBadge>
            {therapyCase.status === 'ACTIVE' ? (
              <>
                <button
                  type="button"
                  className="btn-secondary text-xs py-1.5 px-3"
                  onClick={() => setConfirmAction('COMPLETE')}
                >
                  Mark completed
                </button>
                <button
                  type="button"
                  className="btn-ghost text-xs text-red-600"
                  onClick={() => setConfirmAction('DISCONTINUE')}
                >
                  Discontinue
                </button>
              </>
            ) : (
              <button
                type="button"
                className="btn-secondary text-xs py-1.5 px-3"
                onClick={async () => {
                  if (!id) return;
                  try {
                    await therapyApi.updateCase(id, { status: 'ACTIVE' });
                    toast.success('Therapy case reopened.');
                    await reload();
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Failed to reopen case');
                  }
                }}
              >
                Reopen case
              </button>
            )}
          </div>
        }
      />

      <ConfirmDialog
        open={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        onConfirm={handleConfirmStatus}
        title={
          confirmAction === 'COMPLETE'
            ? 'Mark therapy case completed?'
            : 'Discontinue therapy case?'
        }
        description={
          confirmAction === 'COMPLETE'
            ? 'Mark this therapy case as completed? You can reopen it later if additional sessions are needed.'
            : 'Discontinue this therapy case? Remaining scheduled sessions will no longer be active.'
        }
        confirmLabel={confirmAction === 'COMPLETE' ? 'Mark completed' : 'Discontinue'}
        variant={confirmAction === 'DISCONTINUE' ? 'danger' : 'default'}
        loading={updatingStatus}
      />

      {error && <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 flex gap-2"><AlertCircle className="w-5 h-5 shrink-0" />{error}</div>}
      {message && <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">{message}</div>}

      {patientInvoices.length > 0 && (() => {
        const pkgIds = new Set((therapyCase.packages || []).map((p) => p.id));
        const relevant = patientInvoices.filter((inv) =>
          (inv.items || []).some((it) => it.billableType === 'THERAPY_PACKAGE' && it.referenceId && pkgIds.has(it.referenceId)),
        );
        const list = relevant.length > 0 ? relevant : patientInvoices;
        const totalBilled = list.reduce((s, inv) => s + Number(inv.grandTotal || 0), 0);
        const totalPaid = list.reduce((s, inv) => s + Number(inv.paidAmount || 0), 0);
        const totalDue = list.reduce((s, inv) => s + Number(inv.outstanding ?? Math.max(0, Number(inv.grandTotal || 0) - Number(inv.paidAmount || 0))), 0);
        const dueInvoice = list.find((inv) => Number(inv.outstanding ?? Math.max(0, Number(inv.grandTotal || 0) - Number(inv.paidAmount || 0))) > 0) || list[0];

        return (
          <div className={`card p-3.5 flex flex-wrap items-center justify-between gap-3 ${totalDue > 0 ? 'border-amber-200 bg-amber-50/40' : 'border-emerald-200 bg-emerald-50/40'}`}>
            <div className="flex flex-wrap items-center gap-4 text-sm">
              <span className="font-semibold text-gray-900 flex items-center gap-1.5">
                <IndianRupee className="w-4 h-4 text-emerald-600" />
                Therapy Billing
              </span>
              <span className="text-gray-600">Total: <strong className="text-gray-900">₹{totalBilled.toLocaleString('en-IN')}</strong></span>
              <span className="text-gray-600">Paid: <strong className="text-emerald-700">₹{totalPaid.toLocaleString('en-IN')}</strong></span>
              <span className="text-gray-600">
                Balance Due:{' '}
                <strong className={totalDue > 0 ? 'text-amber-700' : 'text-emerald-700'}>
                  ₹{totalDue.toLocaleString('en-IN')}
                </strong>
              </span>
            </div>
            {dueInvoice && (
              <div className="flex items-center gap-2">
                {totalPaid > 0 && (
                  <Link
                    to={`/billing/${dueInvoice.id}/print`}
                    className="btn-secondary text-xs py-1.5 px-3"
                  >
                    Print Receipt
                  </Link>
                )}
                <Link
                  to={`/billing/${dueInvoice.id}`}
                  className={totalDue > 0 ? 'btn-primary text-xs py-1.5 px-3' : 'btn-secondary text-xs py-1.5 px-3'}
                >
                  {totalDue > 0 ? 'Collect Balance' : 'View Invoice'}
                </Link>
              </div>
            )}
          </div>
        );
      })()}

      {(() => {
        const daySlotsList: string[] = therapyCase.daySlots || (
          Array.isArray(therapyCase.goals)
            ? (therapyCase.goals.every((g) => typeof g === 'string') ? (therapyCase.goals as string[]) : [])
            : (therapyCase.goals as any)?.daySlots || []
        );
        const timeSlotStr = therapyCase.timeSlot || (therapyCase.goals as any)?.timeSlot || '';

        if (!therapyCase.assessment && daySlotsList.length === 0) return null;

        return (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {therapyCase.assessment && (
              <div className="card p-4">
                <h2 className="text-sm font-semibold text-gray-900 mb-2 flex items-center gap-2">
                  <Stethoscope className="w-4 h-4 text-blue-600" />
                  Provisional diagnosis
                </h2>
                <p className="text-sm text-gray-700 whitespace-pre-wrap bg-gray-50/70 p-2.5 rounded-lg border border-gray-100">
                  {therapyCase.assessment}
                </p>
              </div>
            )}

            {daySlotsList.length > 0 && (
              <div className="card p-4 bg-gradient-to-br from-blue-50/60 to-indigo-50/40 border-blue-200">
                <h2 className="text-sm font-semibold text-blue-900 mb-2 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-blue-600" />
                  Day slots (Recurring schedule)
                </h2>
                <div className="flex flex-wrap gap-2 mt-2">
                  {daySlotsList.map((slot: string) => (
                    <span
                      key={slot}
                      className="px-2.5 py-1 rounded-md text-xs font-semibold bg-blue-100 text-blue-800 border border-blue-200"
                    >
                      {slot}
                    </span>
                  ))}
                  {timeSlotStr && (
                    <span className="px-2.5 py-1 rounded-md text-xs font-semibold bg-indigo-100 text-indigo-800 border border-indigo-200 flex items-center gap-1">
                      <Clock className="w-3 h-3 text-indigo-600" />
                      {timeSlotStr}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })()}

      <Tabs
        items={tabItems}
        value={tab}
        onChange={(k) => selectTab(k as Tab)}
      />

      {tab === 'packages' && (
        <div className="space-y-4">
          <div className="card p-4 flex gap-2">
            <select className="input" value={packageId} onChange={(e) => setPackageId(e.target.value)}>
              <option value="">Assign a package...</option>
              {packages.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.totalSessions} sessions)</option>)}
            </select>
            <button type="button" className="btn-primary" onClick={handleAssign} disabled={!packageId}>Assign & generate sessions</button>
          </div>
          {(therapyCase.packages || []).length > 0 && (
            <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl flex items-center justify-between">
              <span className="text-xs text-blue-900 font-medium">Sessions generated from active package. Ready to assign doctor slots?</span>
              <Link to={`/appointments/assign/${therapyCase.patientId}`} className="text-xs font-semibold text-blue-700 hover:underline">
                Assign Doctor & Schedule Slots &rarr;
              </Link>
            </div>
          )}
          {(therapyCase.packages || []).map((p) => (
            <div key={p.id} className="card p-4 flex justify-between">
              <div>
                <p className="font-medium">{p.package?.name}</p>
                <p className="text-sm text-gray-500">{p.usedSessions} used / {p.remainingSessions} remaining</p>
              </div>
              <p className="text-sm">Expires {formatCalendarDate(p.expiryDate)}</p>
            </div>
          ))}
        </div>
      )}

      {tab === 'sessions' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-blue-50 border border-blue-200 rounded-xl">
            <div>
              <p className="text-sm font-semibold text-blue-950">Schedule & Doctor Slot Assignment</p>
              <p className="text-xs text-blue-800">Assign attending doctors and specific time slots across all sessions on the clinic calendar.</p>
            </div>
            <Link
              to={`/appointments/assign/${therapyCase.patientId}`}
              className="btn-primary text-xs py-1.5 px-3 whitespace-nowrap"
            >
              Assign Doctors & Slots &rarr;
            </Link>
          </div>
          <div className="card overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">When</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Doctor</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Coverage</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Attendance</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {[...(therapyCase.sessions || [])]
                .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime())
                .map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3 text-sm">{formatDate(s.scheduledAt)}</td>
                  <td className="px-4 py-3 text-sm">{s.doctor ? doctorLabel(s.doctor.name) : '—'}</td>
                  <td className="px-4 py-3 text-sm">{s.patientPackageId ? 'Package' : 'Session-wise'}</td>
                  <td className="px-4 py-3"><span className={SESSION_BADGE[s.status]}>{s.status}</span></td>
                  <td className="px-4 py-3">
                    {s.attendance ? (
                      <div className="space-y-1">
                        <span className="text-sm">{s.attendance.status}</span>
                        {s.status === 'COMPLETED' && pending.some((p) => p.sessionId === s.id) && (
                          <button
                            type="button"
                            className="block text-xs font-medium text-blue-600 hover:underline"
                            onClick={() => selectTab('notes', s.id)}
                          >
                            Add doctor note
                          </button>
                        )}
                      </div>
                    ) : s.status === 'SCHEDULED' ? (
                      <div className="flex gap-1">
                        <button type="button" className="btn-primary text-xs px-2 py-1" onClick={() => handleAttendance(s.id, 'PRESENT')}>Present</button>
                        <button type="button" className="btn-secondary text-xs px-2 py-1" onClick={() => handleAttendance(s.id, 'ABSENT')}>Absent</button>
                        <button type="button" className="btn-ghost text-xs px-2 py-1" onClick={() => handleAttendance(s.id, 'LATE')}>Late</button>
                      </div>
                    ) : null}
                    {s.status === 'SCHEDULED' && (
                      <div className="mt-2 flex gap-1">
                        <input
                          type="datetime-local"
                          className="input text-xs"
                          value={reschedule.sessionId === s.id ? reschedule.scheduledAt : ''}
                          onChange={(e) => setReschedule({ sessionId: s.id, scheduledAt: e.target.value })}
                        />
                        <button
                          type="button"
                          className="btn-outline text-xs"
                          disabled={reschedule.sessionId !== s.id || !reschedule.scheduledAt}
                          onClick={async () => {
                            await therapyApi.rescheduleSession(s.id, new Date(reschedule.scheduledAt).toISOString());
                            setReschedule({ sessionId: '', scheduledAt: '' });
                            await reload();
                          }}
                        >
                          Reschedule
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </div>
      )}

      {tab === 'notes' && (
        <div className="space-y-4">
          {pending.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-2">
              <p className="text-sm font-semibold text-amber-900">Doctor notes pending after completed sessions</p>
              <p className="text-xs text-amber-800">
                After Present/Late, the attending doctor must add a SOAP note. All doctors on this case can read each other’s prior notes.
              </p>
              <ul className="space-y-1">
                {pending.map((item) => (
                  <li key={item.sessionId} className="flex flex-wrap items-center justify-between gap-2 text-sm text-amber-950">
                    <span>
                      {formatDate(item.scheduledAt)}
                      {item.doctor ? ` · ${doctorLabel(item.doctor.name)}` : ''}
                    </span>
                    <button
                      type="button"
                      className="text-blue-700 font-medium hover:underline"
                      onClick={() => setNoteSessionId(item.sessionId)}
                    >
                      Add note
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <form onSubmit={handleNote} className="card p-4 space-y-3">
            <div>
              <label className="label">Completed session</label>
              <select
                className="input"
                value={noteSessionId}
                onChange={(e) => setNoteSessionId(e.target.value)}
                required
              >
                <option value="">Select completed session</option>
                {completedSessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {formatDate(s.scheduledAt)}
                    {s.doctor ? ` · ${doctorLabel(s.doctor.name)}` : ''}
                    {pending.some((p) => p.sessionId === s.id) ? ' · note pending' : ''}
                  </option>
                ))}
              </select>
              {completedSessions.length === 0 && (
                <p className="text-xs text-gray-500 mt-1">No completed sessions yet. Mark Present/Late on Sessions first.</p>
              )}
            </div>
            {SOAP_FIELDS.map((field) => (
              <textarea
                key={field.key}
                className="input"
                rows={2}
                placeholder={field.label}
                value={(note[field.key] as string) || ''}
                onChange={(e) => setNote({ ...note, [field.key]: e.target.value })}
              />
            ))}
            <div className="flex flex-wrap gap-2">
              <button className="btn-primary" type="submit" disabled={savingNote || !noteSessionId}>
                {savingNote ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Plus className="w-4 h-4 mr-2" />}
                Save doctor / clinical note
              </button>
              <button
                type="button"
                className={isRecording ? 'btn-danger' : 'btn-secondary'}
                onClick={isRecording ? stopRecording : startRecording}
                disabled={isTranscribing || !noteSessionId}
              >
                {isTranscribing ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : isRecording ? <Square className="w-4 h-4 mr-2" /> : <Mic className="w-4 h-4 mr-2" />}
                {isTranscribing ? 'Transcribing…' : isRecording ? 'Stop recording' : 'Record voice draft'}
              </button>
            </div>
            <p className="text-xs text-gray-500">
              Doctor notes are allowed only after the session is completed. Voice drafts must be approved before they become clinical records.
            </p>
          </form>

          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-gray-800">Note history (all doctors)</h2>
            {noteHistory.length === 0 ? (
              <div className="card p-6 text-center text-sm text-gray-500">No notes on this case yet.</div>
            ) : (
              noteHistory.map(({ note: n, scheduledAt, doctorName }) => (
                <div key={n.id} className="card p-4 space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-gray-900">
                        {n.authoredBy?.name || 'Unknown author'}
                        <span className="ml-2 text-xs font-medium text-gray-500">
                          {authorRole(n.authoredBy?.staffType)}
                        </span>
                      </p>
                      <p className="text-xs text-gray-500">
                        Session {formatDate(scheduledAt)}
                        {doctorName ? ` · attending ${doctorLabel(doctorName)}` : ''}
                        {' · written '}
                        {formatDate(n.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {n.isAiDraft && !n.aiReviewed && <span className="badge-warning">AI draft</span>}
                      {n.isAiDraft && n.aiReviewed && <span className="badge-success">AI reviewed</span>}
                      {n.isAiDraft && !n.aiReviewed && (
                        <button
                          type="button"
                          className="text-sm text-blue-600 hover:underline"
                          onClick={async () => {
                            await therapyApi.updateNote(n.id, { aiReviewed: true });
                            await reload();
                          }}
                        >
                          Approve AI draft
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
                    {SOAP_FIELDS.map((field) => {
                      const value = n[field.key];
                      if (!value || typeof value !== 'string') return null;
                      return (
                        <div key={field.key} className="rounded-lg bg-slate-50 border border-slate-100 p-2">
                          <p className="text-[11px] uppercase tracking-wide text-slate-400 font-semibold">{field.label}</p>
                          <p className="text-slate-800 whitespace-pre-wrap mt-0.5">{value}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'progress' && (
        <div className="space-y-4">
          <form
            className="card p-4 grid grid-cols-1 md:grid-cols-4 gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!id) return;
              await therapyApi.addProgress(id, { metric: metric.metric, value: metric.value ? Number(metric.value) : undefined, note: metric.note });
              setMetric({ metric: '', value: '', note: '' });
              await reload();
            }}
          >
            <input className="input" placeholder="Metric" value={metric.metric} onChange={(e) => setMetric({ ...metric, metric: e.target.value })} required />
            <input className="input" placeholder="Value" value={metric.value} onChange={(e) => setMetric({ ...metric, value: e.target.value })} />
            <input className="input" placeholder="Note" value={metric.note} onChange={(e) => setMetric({ ...metric, note: e.target.value })} />
            <button className="btn-primary" type="submit">Record</button>
          </form>
          {(therapyCase.progress || []).map((p) => (
            <div key={p.id} className="card p-4 flex justify-between">
              <div>
                <p className="font-medium">{p.metric}</p>
                <p className="text-sm text-gray-500">{p.note}</p>
              </div>
              <p>{p.value ?? '—'}</p>
            </div>
          ))}
        </div>
      )}

      {tab === 'goals' && <CaseSoapGoalsPanel caseId={therapyCase.id} />}

      {tab === 'ai' && (
        <div className="space-y-4">
          <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg text-sm text-yellow-800">
            AI output is a draft only. It is not a clinical record until a therapist approves it.
          </div>
          <button type="button" className="btn-primary" onClick={async () => { if (!id) return; await therapyApi.generateSummary(id); await reload(); }}>
            Generate AI summary draft
          </button>
          {(therapyCase.aiSummaries || []).map((s) => (
            <div key={s.id} className="card p-4 space-y-2">
              <div className="flex justify-between">
                <span className={s.isReviewed ? 'badge-success' : 'badge-warning'}>{s.isReviewed ? 'Reviewed' : 'Draft — needs review'}</span>
                {!s.isReviewed && (
                  <button type="button" className="btn-primary text-sm" onClick={async () => { await therapyApi.reviewSummary(s.id, true); await reload(); }}>
                    Approve
                  </button>
                )}
              </div>
              <pre className="text-sm whitespace-pre-wrap font-sans text-gray-700">{s.content}</pre>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
