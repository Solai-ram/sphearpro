import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, Loader2, Sparkles, Stethoscope } from 'lucide-react';
import { therapyApi } from '../../services/therapy';
import type { TherapyNote } from '../../types/therapy';
import { StructuredSoapEditor } from '../../components/therapy/StructuredSoapEditor';
import { CaseSoapGoalsPanel } from '../../components/therapy/CaseSoapGoalsPanel';
import {
  CardSkeleton,
  EmptyState,
  PageHeader,
  StatusBadge,
  Tabs,
  inferStatusTone,
  toast,
} from '../../components/ui';

type Outcome = 'COMPLETED' | 'CANCELLED' | 'ABSENT';
type Tab = 'previous' | 'current' | 'goals';

function formatWhen(iso: string) {
  return new Date(iso).toLocaleString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function doctorLabel(name?: string) {
  if (!name) return 'Doctor';
  return `Dr. ${name.replace(/^Dr\.?\s*/i, '')}`;
}

function authorRole(staffType?: string) {
  if (staffType === 'DOCTOR') return 'Doctor';
  return staffType || 'Staff';
}

function noteBody(n: TherapyNote) {
  return [
    n.subjective,
    n.objective,
    n.activities,
    n.observations,
    n.progress,
    n.challenges,
    n.nextPlan,
  ]
    .filter((part) => typeof part === 'string' && part.trim())
    .join('\n\n');
}

export function DoctorSessionWorkspacePage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>('current');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [workspace, setWorkspace] = useState<Awaited<
    ReturnType<typeof therapyApi.getDoctorSessionWorkspace>
  > | null>(null);
  const [outcome, setOutcome] = useState<Outcome | ''>('');
  const [summarizing, setSummarizing] = useState(false);

  const load = async (opts?: { silent?: boolean }) => {
    if (!sessionId) return;
    if (!opts?.silent) {
      setLoading(true);
      setError(null);
    }
    try {
      const data = await therapyApi.getDoctorSessionWorkspace(sessionId);
      setWorkspace(data);
      // Reopen a saved draft directly instead of hiding the SOAP form.
      const sessionNotes = ((data as any).session?.notes || []) as { status?: string }[];
      if (
        data.session?.status === 'SCHEDULED' &&
        sessionNotes.some((n) => n.status === 'DRAFT' || n.status === 'IN_REVIEW')
      ) {
        setOutcome('COMPLETED');
      }
    } catch (err) {
      if (!opts?.silent) {
        setError(err instanceof Error ? err.message : 'Failed to load session');
        setWorkspace(null);
      }
      throw err;
    } finally {
      if (!opts?.silent) setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [sessionId]);

  const summarizePriorNotes = async () => {
    if (!workspace?.therapyCase.id) return;
    if (workspace.priorNotes.length === 0) {
      setError('No previous notes to summarize');
      return;
    }
    setSummarizing(true);
    setError(null);
    setMessage(null);
    try {
      await therapyApi.generateSummary(workspace.therapyCase.id);
      try {
        await load({ silent: true });
      } catch {
        // Summary may have saved even if refresh fails
      }
      setMessage('Overall notes summary draft ready. Review it above the list — approve when correct.');
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Failed to generate summary';
      setError(
        raw.toLowerCase().includes('fetch failed')
          ? 'Summarize failed: cannot reach Gemini. Check API key/model and that the API server is running.'
          : raw,
      );
    } finally {
      setSummarizing(false);
    }
  };

  const save = async () => {
    if (!sessionId || !outcome || outcome === 'COMPLETED') return;
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      await therapyApi.recordDoctorSessionOutcome(sessionId, { outcome });
      setMessage(`Session marked ${outcome.toLowerCase()}.`);
      await load();
      setTimeout(() => navigate('/doctor/sessions'), 1200);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4 w-full max-w-6xl mx-auto">
        <CardSkeleton rows={2} />
        <CardSkeleton rows={6} />
      </div>
    );
  }

  if (!workspace) {
    return (
      <div className="w-full max-w-5xl mx-auto">
        <EmptyState
          icon={<Stethoscope className="w-5 h-5" />}
          title="Session not found"
          description={error || 'This clinical session could not be loaded.'}
          action={<Link to="/doctor/sessions" className="btn-secondary">Back to my sessions</Link>}
        />
      </div>
    );
  }

  const { session, therapyCase, priorNotes } = workspace;
  const patient = therapyCase.patient;
  const alreadyDone = session.status !== 'SCHEDULED' || Boolean(session.attendance);
  const canSave = !alreadyDone && (outcome === 'CANCELLED' || outcome === 'ABSENT');

  return (
    <div className="space-y-4 w-full max-w-6xl mx-auto">
      <PageHeader
        title={patient?.name || 'Patient'}
        subtitle={`${patient?.patientNumber || ''} · ${therapyCase.title} · ${formatWhen(session.scheduledAt)}`}
        backTo="/doctor/sessions"
        actions={
          <StatusBadge tone={inferStatusTone(session.status)}>
            {session.status}
          </StatusBadge>
        }
      />

      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex gap-2">
          <AlertCircle className="w-5 h-5 shrink-0" /> {error}
        </div>
      )}
      {message && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
          {message}
        </div>
      )}

      <Tabs
        items={[
          { id: 'previous', label: 'Previous records', count: priorNotes.length || undefined },
          { id: 'current', label: 'Current session & SOAP Report' },
          { id: 'goals', label: 'Goals & Progress' },
        ]}
        value={tab}
        onChange={(k) => setTab(k as Tab)}
      />

      {tab === 'previous' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-gray-600">
              {priorNotes.length} prior note{priorNotes.length === 1 ? '' : 's'} on this case
            </p>
            <button
              type="button"
              className="btn-secondary text-sm"
              disabled={summarizing || priorNotes.length === 0}
              onClick={summarizePriorNotes}
              title="Create one short overall summary of all prior notes"
            >
              {summarizing ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4 mr-2" />
              )}
              {summarizing ? 'Summarizing…' : 'Summarize all notes'}
            </button>
          </div>

          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            Summarize creates one short overall draft of all prior notes. It is not a clinical record until you approve it.
          </div>

          {(workspace.aiSummaries || []).map((s) => (
            <div key={s.id} className="card p-4 space-y-2 border-blue-100 bg-blue-50/40">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-blue-600" />
                  <span className="text-sm font-semibold text-gray-900">Overall notes summary</span>
                  <span className={s.isReviewed ? 'badge-success' : 'badge-warning'}>
                    {s.isReviewed ? 'Reviewed' : 'AI draft'}
                  </span>
                </div>
                {!s.isReviewed && (
                  <button
                    type="button"
                    className="text-sm font-medium text-blue-700 hover:underline"
                    onClick={async () => {
                      try {
                        await therapyApi.reviewSummary(s.id, true);
                        await load();
                        toast.success('Summary marked as reviewed.');
                      } catch (err) {
                        setError(err instanceof Error ? err.message : 'Failed to approve summary');
                      }
                    }}
                  >
                    Approve draft
                  </button>
                )}
              </div>
              <p className="text-xs text-gray-500">
                {new Date(s.createdAt).toLocaleString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </p>
              <pre className="text-sm whitespace-pre-wrap font-sans text-gray-800">{s.content}</pre>
            </div>
          ))}

          {priorNotes.length === 0 ? (
            <div className="card p-8 text-center text-sm text-gray-500">
              No previous notes on this therapy case yet.
            </div>
          ) : (
            priorNotes.map((n) => (
              <div key={n.id} className="card p-4 space-y-2">
                <div className="flex flex-wrap justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-gray-900">
                      {n.authoredBy?.name || 'Unknown'}
                      <span className="ml-2 text-xs font-medium text-gray-500">
                        {authorRole(n.authoredBy?.staffType)}
                      </span>
                    </p>
                    <p className="text-xs text-gray-500">
                      Session {formatWhen(n.scheduledAt)}
                      {n.sessionDoctor ? ` · ${doctorLabel(n.sessionDoctor.name)}` : ''}
                    </p>
                  </div>
                  {n.isAiDraft && !n.aiReviewed && <span className="badge-warning">AI draft</span>}
                </div>
                <p className="text-sm text-slate-800 whitespace-pre-wrap">
                  {noteBody(n) || '—'}
                </p>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'goals' && <CaseSoapGoalsPanel caseId={workspace.therapyCase.id} />}

      {tab === 'current' && (
        <div className="space-y-4">
          {alreadyDone ? (
            <>
              <div className="card p-4 space-y-2">
                <p className="font-medium text-gray-900">
                  Session recorded — Status: <span className="font-semibold">{session.status}</span>
                  {session.attendance ? ` · Attendance: ${session.attendance.status}` : ''}
                </p>
                {session.status === 'RESCHEDULED' && (
                  <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                    <span>This visit was rescheduled to another slot.</span>
                    <Link to="/doctor/sessions" className="font-semibold text-blue-700 hover:underline">
                      View upcoming sessions &rarr;
                    </Link>
                  </p>
                )}
              </div>
              {session.status === 'COMPLETED' && (
                <StructuredSoapEditor sessionId={session.id} onCompleted={() => load({ silent: true })} />
              )}
            </>
          ) : (
            <>
              <div className="card p-5 space-y-3">
                <h2 className="text-sm font-semibold text-gray-900">Session status</h2>
                <p className="text-xs text-gray-500">
                  Only you (the assigned doctor) can record this visit.
                  {outcome === 'COMPLETED' && ' Fill the SOAP Report below and save or Sign & Lock to complete the session.'}
                </p>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { value: 'COMPLETED' as const, label: 'Completed' },
                      { value: 'CANCELLED' as const, label: 'Cancelled' },
                      { value: 'ABSENT' as const, label: 'Absent' },
                    ]
                  ).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className={
                        outcome === opt.value
                          ? 'btn-primary'
                          : 'btn-secondary'
                      }
                      onClick={() => setOutcome(opt.value)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {outcome === 'COMPLETED' && (
                <StructuredSoapEditor sessionId={session.id} onCompleted={() => load({ silent: true })} />
              )}

              {(outcome === 'CANCELLED' || outcome === 'ABSENT') && (
                <>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
                    No clinical note is required for {outcome.toLowerCase()} sessions.
                  </div>
                  <button
                    type="button"
                    className="btn-primary"
                    disabled={!canSave || saving}
                    onClick={save}
                  >
                    {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                    Save session status
                  </button>
                </>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
