import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle,
  FilePlus,
  History,
  Lock,
  Mic,
  Printer,
  ShieldAlert,
  Sparkles,
  Square,
  Users,
} from 'lucide-react';
import { soapApi } from '../../services/soap';
import type {
  GoalChangeAction,
  HomePracticeStatus,
  PromptLevel,
  SessionGoalDataRow,
  SessionGoalStatus,
  SoapNoteDetail,
  SoapReporterType,
  SoapTemplateMaster,
  SoapWorkspaceResponse,
  TherapySessionMode,
  TherapyShortTermGoal,
} from '../../types/soap';

const PROMPT_LEVELS: PromptLevel[] = ['INDEPENDENT', 'VERBAL', 'GESTURAL', 'MODEL', 'PHYSICAL'];
const GOAL_STATUSES: SessionGoalStatus[] = ['ACHIEVED', 'PROGRESSING', 'PLATEAU', 'REGRESSED', 'NOT_ADDRESSED'];
const SAFETY_FLAG_OPTIONS = ['cough', 'gag', 'choking', 'desaturation'] as const;

export function StructuredSoapEditor({
  sessionId,
  onCompleted,
}: {
  sessionId: string;
  onCompleted?: () => void;
}) {
  const [workspace, setWorkspace] = useState<SoapWorkspaceResponse | null>(null);
  const [templates, setTemplates] = useState<SoapTemplateMaster[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [signing, setSigning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // Active note ID (if editing/viewing existing structured note)
  const [activeNote, setActiveNote] = useState<SoapNoteDetail | null>(null);

  // Header editable session fields
  const [sessionMode, setSessionMode] = useState<TherapySessionMode>('INDIVIDUAL');
  const [actualDuration, setActualDuration] = useState<string>('40');

  // S: Subjective
  const [reportedBy, setReportedBy] = useState<SoapReporterType>('PARENT');
  const [generalState, setGeneralState] = useState('');
  const [homePracticeStatus, setHomePracticeStatus] = useState<HomePracticeStatus>('YES');
  const [homePracticeDetail, setHomePracticeDetail] = useState('');
  const [arrivalState, setArrivalState] = useState('');
  const [newConcerns, setNewConcerns] = useState('');

  // O: Objective
  const [selectedDomains, setSelectedDomains] = useState<string[]>([]);
  const [activities, setActivities] = useState('');
  const [domainObservations, setDomainObservations] = useState('');
  const [behaviourEngagement, setBehaviourEngagement] = useState('');
  const [equipmentAac, setEquipmentAac] = useState('');
  const [functionalOutcome, setFunctionalOutcome] = useState('');
  const [teleTechnicalIssues, setTeleTechnicalIssues] = useState('');
  const [teleFacilitator, setTeleFacilitator] = useState('');
  const [safetyFlags, setSafetyFlags] = useState<string[]>([]);
  const [abcAntecedent, setAbcAntecedent] = useState('');
  const [abcBehaviour, setAbcBehaviour] = useState('');
  const [abcConsequence, setAbcConsequence] = useState('');
  const [goalRows, setGoalRows] = useState<Record<string, SessionGoalDataRow>>({});

  // A: Assessment
  const [comparisonWithPrevious, setComparisonWithPrevious] = useState('');
  const [factorsAffecting, setFactorsAffecting] = useState('');
  const [overallResponse, setOverallResponse] = useState('');
  const [prognosisImpression, setPrognosisImpression] = useState('');

  // P: Plan
  const [nextSessionTargets, setNextSessionTargets] = useState('');
  const [goalChangeAction, setGoalChangeAction] = useState<GoalChangeAction>('CONTINUE');
  const [strategyCueingChanges, setStrategyCueingChanges] = useState('');
  const [homeProgram, setHomeProgram] = useState('');
  const [frequencyAndNextDate, setFrequencyAndNextDate] = useState('');
  const [referrals, setReferrals] = useState('');

  // Dictation / Voice-to-SOAP
  const [dictationText, setDictationText] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  // Addendum, Audit, Caregiver modal
  const [showAudit, setShowAudit] = useState(false);
  const [showAddendumForm, setShowAddendumForm] = useState(false);
  const [addendumReason, setAddendumReason] = useState('');
  const [addendumContent, setAddendumContent] = useState('');
  const [caregiverView, setCaregiverView] = useState<Awaited<ReturnType<typeof soapApi.getCaregiverSummary>> | null>(null);

  const hydrateFromNote = (n: SoapNoteDetail) => {
    setActiveNote(n);
    if (n.templateId) setSelectedTemplateId(n.templateId);
    if (n.sessionMode) setSessionMode(n.sessionMode);
    if (n.reportedBy) setReportedBy(n.reportedBy);
    if (n.homePracticeStatus) setHomePracticeStatus(n.homePracticeStatus);

    const s = n.subjectiveData || {};
    setGeneralState(s.generalState || '');
    setHomePracticeDetail(s.homePracticeDetail || '');
    setArrivalState(s.arrivalState || '');
    setNewConcerns(s.newConcerns || '');

    const o = n.objectiveData || {};
    setSelectedDomains(Array.isArray(o.selectedDomains) ? o.selectedDomains : []);
    setActivities(o.activities || '');
    setDomainObservations(o.domainObservations || '');
    setBehaviourEngagement(o.behaviourEngagement || '');
    setEquipmentAac(Array.isArray(o.equipmentAac) ? o.equipmentAac.join(', ') : o.equipmentAac || '');
    setFunctionalOutcome(o.functionalOutcome || '');
    setTeleTechnicalIssues(o.teleTechnicalIssues || '');
    setTeleFacilitator(o.teleFacilitator || '');
    setAbcAntecedent(o.abcRecord?.antecedent || '');
    setAbcBehaviour(o.abcRecord?.behaviour || '');
    setAbcConsequence(o.abcRecord?.consequence || '');

    setSafetyFlags(Array.isArray(n.safetyFlags) ? n.safetyFlags : []);

    const a = n.assessmentData || {};
    setComparisonWithPrevious(a.comparisonWithPrevious || '');
    setFactorsAffecting(
      Array.isArray(a.factorsAffectingPerformance)
        ? a.factorsAffectingPerformance.join(', ')
        : a.factorsAffectingPerformance || '',
    );
    setOverallResponse(a.overallResponse || '');
    setPrognosisImpression(a.prognosisImpression || '');

    const p = n.planData || {};
    setNextSessionTargets(p.nextSessionTargets || '');
    if (n.goalChangeAction) setGoalChangeAction(n.goalChangeAction);
    setStrategyCueingChanges(p.strategyCueingChanges || '');
    setHomeProgram(p.homeProgram || '');
    setFrequencyAndNextDate(p.frequencyAndNextDate || '');
    setReferrals(p.referrals || '');

    if (n.rawTranscript) setDictationText(n.rawTranscript);

    const rowMap: Record<string, SessionGoalDataRow> = {};
    for (const g of n.goalData || []) {
      rowMap[g.goalId] = g;
    }
    setGoalRows(rowMap);
  };

  const loadWorkspace = async () => {
    setLoading(true);
    setError(null);
    try {
      const [ws, tpls] = await Promise.all([
        soapApi.getSessionWorkspace(sessionId),
        soapApi.listTemplates(),
      ]);
      setWorkspace(ws);
      setTemplates(tpls);
      setSessionMode(ws.header.sessionMode);
      setActualDuration(String(ws.header.actualDurationMinutes ?? ws.header.durationMinutes ?? 40));
      if (ws.template) setSelectedTemplateId(ws.template.id);
      if (ws.notes.length > 0) {
        hydrateFromNote(ws.notes[0]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load SOAP workspace');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWorkspace();
  }, [sessionId]);

  const activeTemplate =
    templates.find((t) => t.id === selectedTemplateId) || workspace?.template || null;
  const isLocked =
    activeNote?.status === 'SIGNED_LOCKED' || activeNote?.status === 'ADDENDUM';

  const allShortTermGoals: TherapyShortTermGoal[] = (workspace?.goals || []).flatMap(
    (ltg) => ltg.shortTermGoals || [],
  );

  const updateGoalRow = (goalId: string, patch: Partial<SessionGoalDataRow>) => {
    setGoalRows((prev) => ({
      ...prev,
      [goalId]: {
        ...(prev[goalId] || {}),
        goalId,
        ...patch,
      },
    }));
  };

  const buildPayload = (completeSession: boolean) => ({
    noteId: activeNote?.id,
    templateId: activeTemplate?.id ?? null,
    status: 'IN_REVIEW' as const,
    discipline: activeTemplate?.discipline ?? null,
    sessionMode,
    actualDurationMinutes: actualDuration ? Number(actualDuration) : null,
    reportedBy,
    homePracticeStatus,
    subjectiveData: {
      generalState,
      homePracticeDetail,
      arrivalState,
      newConcerns,
    },
    objectiveData: {
      selectedDomains,
      activities,
      domainObservations,
      behaviourEngagement,
      equipmentAac: equipmentAac
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      functionalOutcome,
      ...(sessionMode === 'TELE' ? { teleTechnicalIssues, teleFacilitator } : {}),
      ...(abcAntecedent || abcBehaviour || abcConsequence
        ? {
            abcRecord: {
              antecedent: abcAntecedent,
              behaviour: abcBehaviour,
              consequence: abcConsequence,
            },
          }
        : {}),
    },
    assessmentData: {
      comparisonWithPrevious,
      factorsAffectingPerformance: factorsAffecting
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      overallResponse,
      prognosisImpression,
    },
    planData: {
      nextSessionTargets,
      strategyCueingChanges,
      homeProgram,
      frequencyAndNextDate,
      referrals,
    },
    goalChangeAction,
    safetyFlags,
    goalData: Object.values(goalRows).filter(
      (g) =>
        g.trialsTotal != null ||
        g.trialsCorrect != null ||
        g.durationSeconds != null ||
        g.measuredValue != null ||
        g.countValue != null ||
        g.rateValue != null ||
        g.goalStatus != null ||
        (g.notes && g.notes.trim()),
    ),
    completeSession,
  });

  const handleSave = async (completeSession: boolean) => {
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const saved = await soapApi.saveNote(sessionId, buildPayload(completeSession));
      hydrateFromNote(saved);
      setMessage(
        completeSession
          ? 'Session marked Completed and SOAP note saved. Review and Sign & Lock when ready.'
          : 'SOAP draft saved.',
      );
      if (completeSession && onCompleted) onCompleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save SOAP note');
    } finally {
      setSaving(false);
    }
  };

  const handleSignAndLock = async () => {
    setSigning(true);
    setError(null);
    setMessage(null);
    try {
      let noteId = activeNote?.id;
      if (!noteId) {
        const saved = await soapApi.saveNote(sessionId, buildPayload(true));
        noteId = saved.id;
      } else {
        await soapApi.saveNote(sessionId, buildPayload(workspace?.header.status === 'SCHEDULED'));
      }
      const signed = await soapApi.signNote(noteId);
      hydrateFromNote(signed);
      setMessage('SOAP note signed and locked. Further changes require an addendum.');
      if (onCompleted) onCompleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to sign SOAP note');
    } finally {
      setSigning(false);
    }
  };

  const handleAddAddendum = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeNote) return;
    setError(null);
    try {
      const updated = await soapApi.addAddendum(activeNote.id, {
        reason: addendumReason,
        content: addendumContent,
      });
      hydrateFromNote(updated);
      setShowAddendumForm(false);
      setAddendumReason('');
      setAddendumContent('');
      setMessage('Addendum added.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add addendum');
    }
  };

  const handleExtractFromText = async () => {
    if (!dictationText.trim()) return;
    setExtracting(true);
    setError(null);
    try {
      const draft = await soapApi.generateDraftFromText(sessionId, {
        text: dictationText,
        templateId: activeTemplate?.id,
        noteId: activeNote?.id,
      });
      hydrateFromNote(draft);
      setMessage('AI extracted structured SOAP draft from transcript. Review highlighted flags before signing.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI extraction failed');
    } finally {
      setExtracting(false);
    }
  };

  const startRecording = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        setExtracting(true);
        try {
          const draft = await soapApi.generateDraftFromAudio(sessionId, blob, {
            templateId: activeTemplate?.id,
            noteId: activeNote?.id,
          });
          hydrateFromNote(draft);
          setMessage('Voice transcribed & extracted to SOAP draft. Review flagged fields before signing.');
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Voice-to-SOAP failed');
        } finally {
          setExtracting(false);
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Microphone access denied');
    }
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
    setIsRecording(false);
  };

  const openCaregiverCopy = async () => {
    if (!activeNote) return;
    try {
      const summary = await soapApi.getCaregiverSummary(activeNote.id);
      setCaregiverView(summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load caregiver copy');
    }
  };

  if (loading) return <div className="p-6 text-sm text-gray-500">Loading SOAP workspace...</div>;
  if (!workspace) return <div className="p-6 text-sm text-red-600">Unable to load SOAP workspace.</div>;

  const h = workspace.header;
  const flaggedSet = new Set(activeNote?.flaggedMissingFields || []);

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="card p-4 bg-slate-50 border border-slate-200 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-500 font-semibold">
              SOAP Session Report • Session #{h.sessionNumber}
            </p>
            <h3 className="text-base font-bold text-slate-900">
              {h.client.name} ({h.client.patientNumber}) {h.client.age ? `• ${h.client.age}` : ''}
              {h.diagnosis ? ` • ${h.diagnosis}` : ''}
            </h3>
            <p className="text-xs text-slate-600">
              {h.therapyType?.name || 'Therapy'} • {h.clinician?.name || 'Clinician'}
              {h.clinician?.qualification ? ` (${h.clinician.qualification})` : ''} •{' '}
              {new Date(h.scheduledAt).toLocaleString('en-IN')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {activeNote && (
              <span
                className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                  isLocked
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {activeNote.status}
              </span>
            )}
            {activeNote && (
              <>
                <button type="button" className="btn-secondary text-xs" onClick={openCaregiverCopy}>
                  <Users className="w-3.5 h-3.5 mr-1" /> Caregiver Copy
                </button>
                <button type="button" className="btn-secondary text-xs" onClick={() => window.print()}>
                  <Printer className="w-3.5 h-3.5 mr-1" /> Print PDF
                </button>
                <button type="button" className="btn-ghost text-xs" onClick={() => setShowAudit(!showAudit)}>
                  <History className="w-3.5 h-3.5 mr-1" /> Audit ({(activeNote.editLogs?.length || 0) + (activeNote.addendums?.length || 0)})
                </button>
              </>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-slate-200">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">SOAP Template</label>
            <select
              disabled={isLocked}
              className="input w-full text-sm"
              value={selectedTemplateId}
              onChange={(e) => setSelectedTemplateId(e.target.value)}
            >
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} {t.isDefault ? '(Default)' : ''}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Session Mode</label>
            <select
              disabled={isLocked}
              className="input w-full text-sm"
              value={sessionMode}
              onChange={(e) => setSessionMode(e.target.value as TherapySessionMode)}
            >
              <option value="INDIVIDUAL">Individual (Clinic)</option>
              <option value="GROUP">Group</option>
              <option value="TELE">Tele-practice (Video)</option>
              <option value="HOME_VISIT">Home Visit</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Actual Duration (min)</label>
            <input
              disabled={isLocked}
              type="number"
              className="input w-full text-sm"
              value={actualDuration}
              onChange={(e) => setActualDuration(e.target.value)}
            />
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 text-red-700 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {message && (
        <div className="p-3 rounded-lg bg-emerald-50 text-emerald-800 text-sm flex items-center gap-2">
          <CheckCircle className="w-4 h-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {/* AI Mismatch / Missing Flags Banner */}
      {((activeNote?.aiMismatchFlags?.length || 0) > 0 ||
        (activeNote?.flaggedMissingFields?.length || 0) > 0) && (
        <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
          <div className="font-semibold flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            Items flagged for clinician review:
          </div>
          {activeNote?.aiMismatchFlags?.map((m, i) => (
            <p key={i}>• {m.message}</p>
          ))}
          {(activeNote?.flaggedMissingFields?.length || 0) > 0 && (
            <p>• Missing from dictation: {activeNote?.flaggedMissingFields?.join(', ')}</p>
          )}
        </div>
      )}

      {/* Voice / Dictation to SOAP */}
      {!isLocked && (
        <div className="card p-4 space-y-3 border border-indigo-100 bg-indigo-50/30">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold text-indigo-950 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-indigo-600" /> Voice / Dictation to Structured SOAP
            </span>
            <div className="flex gap-2">
              {!isRecording ? (
                <button
                  type="button"
                  onClick={startRecording}
                  disabled={extracting}
                  className="btn-secondary text-xs"
                >
                  <Mic className="w-3.5 h-3.5 mr-1" /> Record Voice (Tamil / English)
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopRecording}
                  className="btn-danger text-xs"
                >
                  <Square className="w-3.5 h-3.5 mr-1" /> Stop & Extract
                </button>
              )}
              <button
                type="button"
                onClick={handleExtractFromText}
                disabled={extracting || !dictationText.trim()}
                className="btn-primary text-xs"
              >
                {extracting ? 'Extracting...' : 'Extract SOAP from Text'}
              </button>
            </div>
          </div>
          <textarea
            rows={2}
            className="input w-full text-sm bg-white"
            value={dictationText}
            onChange={(e) => setDictationText(e.target.value)}
            placeholder="Dictate or paste session summary (Tamil/English mixed supported). AI extracts spoken facts into S, O, A, P and goal rows without inventing numbers."
          />
        </div>
      )}

      {/* S: Subjective */}
      <div className="card p-4 space-y-3">
        <h4 className="font-semibold text-gray-900">S — Subjective (Reported)</h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Reported by *</label>
            <select
              disabled={isLocked}
              className="input w-full text-sm"
              value={reportedBy}
              onChange={(e) => setReportedBy(e.target.value as SoapReporterType)}
            >
              <option value="PARENT">Parent</option>
              <option value="CAREGIVER">Caregiver</option>
              <option value="TEACHER">Teacher</option>
              <option value="CLIENT">Client</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Home practice completed</label>
            <select
              disabled={isLocked}
              className="input w-full text-sm"
              value={homePracticeStatus}
              onChange={(e) => setHomePracticeStatus(e.target.value as HomePracticeStatus)}
            >
              <option value="YES">Yes</option>
              <option value="PARTIAL">Partial</option>
              <option value="NO">No</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Home practice detail</label>
            <input
              disabled={isLocked}
              className="input w-full text-sm"
              value={homePracticeDetail}
              onChange={(e) => setHomePracticeDetail(e.target.value)}
              placeholder="e.g. Practised 4 of 7 days"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">General state (mood, sleep, illness)</label>
            <textarea
              disabled={isLocked}
              rows={2}
              className="input w-full text-sm"
              value={generalState}
              onChange={(e) => setGeneralState(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">State at arrival & new concerns</label>
            <textarea
              disabled={isLocked}
              rows={2}
              className="input w-full text-sm"
              value={arrivalState}
              onChange={(e) => setArrivalState(e.target.value)}
              placeholder="Alertness, cooperation, caregiver questions..."
            />
          </div>
        </div>
      </div>

      {/* O: Objective */}
      <div className="card p-4 space-y-4">
        <h4 className="font-semibold text-gray-900">O — Objective (Measured & Observed)</h4>

        {activeTemplate?.schemaConfig?.objectiveDomains?.length ? (
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1.5">Domains targeted</label>
            <div className="flex flex-wrap gap-1.5">
              {activeTemplate.schemaConfig.objectiveDomains.map((dom) => {
                const active = selectedDomains.includes(dom);
                return (
                  <button
                    key={dom}
                    type="button"
                    disabled={isLocked}
                    onClick={() =>
                      setSelectedDomains((prev) =>
                        active ? prev.filter((x) => x !== dom) : [...prev, dom],
                      )
                    }
                    className={`px-2.5 py-1 rounded text-xs font-medium border ${
                      active
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white text-gray-700 border-gray-300'
                    }`}
                  >
                    {dom}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Activities, techniques & materials used *
            </label>
            <textarea
              disabled={isLocked}
              rows={2}
              className={`input w-full text-sm ${flaggedSet.has('objectiveData.activities') ? 'border-amber-400 bg-amber-50/40' : ''}`}
              value={activities}
              onChange={(e) => setActivities(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Behaviour, engagement & equipment / AAC
            </label>
            <textarea
              disabled={isLocked}
              rows={2}
              className="input w-full text-sm"
              value={behaviourEngagement}
              onChange={(e) => setBehaviourEngagement(e.target.value)}
            />
            <input
              disabled={isLocked}
              className="input w-full text-xs mt-2"
              value={equipmentAac}
              onChange={(e) => setEquipmentAac(e.target.value)}
              placeholder="Equipment / AAC / sensory tools (comma-separated)"
            />
          </div>
        </div>

        {/* Per-goal performance data */}
        {allShortTermGoals.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-gray-100">
            <h5 className="text-xs font-semibold uppercase tracking-wide text-gray-600">
              Per-Goal Session Data (System-Calculated Accuracy)
            </h5>
            <div className="space-y-2">
              {allShortTermGoals.map((stg) => {
                const row = goalRows[stg.id] || { goalId: stg.id };
                const calcAcc =
                  row.trialsTotal && row.trialsTotal > 0 && row.trialsCorrect != null
                    ? Math.round((row.trialsCorrect / row.trialsTotal) * 10000) / 100
                    : null;

                return (
                  <div key={stg.id} className="p-3 rounded-lg bg-gray-50 border border-gray-200 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-medium text-indigo-700">{stg.domain}</span>
                        <p className="text-sm font-medium text-gray-900">{stg.goalText}</p>
                      </div>
                      {calcAcc !== null && (
                        <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 text-xs font-semibold">
                          Calculated: {calcAcc}%
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
                      {(stg.metricType === 'TRIALS_CORRECT' ||
                        stg.metricType === 'OPPORTUNITIES' ||
                        stg.metricType === 'SAMPLE_PERCENTAGE') && (
                        <>
                          <input
                            disabled={isLocked}
                            type="number"
                            min={0}
                            className="input text-xs"
                            placeholder="Correct"
                            value={row.trialsCorrect ?? ''}
                            onChange={(e) =>
                              updateGoalRow(stg.id, {
                                trialsCorrect: e.target.value === '' ? null : Number(e.target.value),
                              })
                            }
                          />
                          <input
                            disabled={isLocked}
                            type="number"
                            min={1}
                            className="input text-xs"
                            placeholder="Total trials"
                            value={row.trialsTotal ?? ''}
                            onChange={(e) =>
                              updateGoalRow(stg.id, {
                                trialsTotal: e.target.value === '' ? null : Number(e.target.value),
                              })
                            }
                          />
                        </>
                      )}

                      {stg.metricType === 'DURATION' && (
                        <input
                          disabled={isLocked}
                          type="number"
                          min={0}
                          className="input text-xs"
                          placeholder="Duration (sec)"
                          value={row.durationSeconds ?? ''}
                          onChange={(e) =>
                            updateGoalRow(stg.id, {
                              durationSeconds: e.target.value === '' ? null : Number(e.target.value),
                            })
                          }
                        />
                      )}

                      {stg.metricType === 'MEASUREMENT_WITH_UNIT' && (
                        <>
                          <input
                            disabled={isLocked}
                            type="number"
                            step="0.01"
                            className="input text-xs"
                            placeholder="Value"
                            value={row.measuredValue ?? ''}
                            onChange={(e) =>
                              updateGoalRow(stg.id, {
                                measuredValue: e.target.value === '' ? null : Number(e.target.value),
                              })
                            }
                          />
                          <input
                            disabled={isLocked}
                            className="input text-xs"
                            placeholder="Unit (dB, s, m)"
                            value={row.measuredUnit ?? ''}
                            onChange={(e) => updateGoalRow(stg.id, { measuredUnit: e.target.value })}
                          />
                        </>
                      )}

                      {stg.metricType === 'COUNT' && (
                        <input
                          disabled={isLocked}
                          type="number"
                          min={0}
                          className="input text-xs"
                          placeholder="Count"
                          value={row.countValue ?? ''}
                          onChange={(e) =>
                            updateGoalRow(stg.id, {
                              countValue: e.target.value === '' ? null : Number(e.target.value),
                            })
                          }
                        />
                      )}

                      {stg.metricType === 'RATE' && (
                        <input
                          disabled={isLocked}
                          type="number"
                          step="0.1"
                          className="input text-xs"
                          placeholder="Rate (e.g. WPM)"
                          value={row.rateValue ?? ''}
                          onChange={(e) =>
                            updateGoalRow(stg.id, {
                              rateValue: e.target.value === '' ? null : Number(e.target.value),
                            })
                          }
                        />
                      )}

                      <select
                        disabled={isLocked}
                        className="input text-xs"
                        value={row.promptLevel ?? ''}
                        onChange={(e) =>
                          updateGoalRow(stg.id, {
                            promptLevel: (e.target.value || null) as PromptLevel | null,
                          })
                        }
                      >
                        <option value="">Prompt level...</option>
                        {PROMPT_LEVELS.map((pl) => (
                          <option key={pl} value={pl}>
                            {pl}
                          </option>
                        ))}
                      </select>

                      <select
                        disabled={isLocked}
                        className="input text-xs"
                        value={row.goalStatus ?? ''}
                        onChange={(e) =>
                          updateGoalRow(stg.id, {
                            goalStatus: (e.target.value || null) as SessionGoalStatus | null,
                          })
                        }
                      >
                        <option value="">Status...</option>
                        {GOAL_STATUSES.map((gs) => (
                          <option key={gs} value={gs}>
                            {gs}
                          </option>
                        ))}
                      </select>

                      <input
                        disabled={isLocked}
                        className="input text-xs"
                        placeholder="Notes"
                        value={row.notes ?? ''}
                        onChange={(e) => updateGoalRow(stg.id, { notes: e.target.value })}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Conditional Tele-practice, ABC, and Safety Flags */}
        {sessionMode === 'TELE' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-gray-100">
            <input
              disabled={isLocked}
              className="input text-xs"
              placeholder="Tele technical issues (e.g. 5 min audio delay)"
              value={teleTechnicalIssues}
              onChange={(e) => setTeleTechnicalIssues(e.target.value)}
            />
            <input
              disabled={isLocked}
              className="input text-xs"
              placeholder="Facilitator role (e.g. Mother handed objects)"
              value={teleFacilitator}
              onChange={(e) => setTeleFacilitator(e.target.value)}
            />
          </div>
        )}

        {activeTemplate?.schemaConfig?.allowAbcRecords && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2 pt-2 border-t border-gray-100">
            <input
              disabled={isLocked}
              className="input text-xs"
              placeholder="ABC Antecedent"
              value={abcAntecedent}
              onChange={(e) => setAbcAntecedent(e.target.value)}
            />
            <input
              disabled={isLocked}
              className="input text-xs"
              placeholder="ABC Behaviour"
              value={abcBehaviour}
              onChange={(e) => setAbcBehaviour(e.target.value)}
            />
            <input
              disabled={isLocked}
              className="input text-xs"
              placeholder="ABC Consequence"
              value={abcConsequence}
              onChange={(e) => setAbcConsequence(e.target.value)}
            />
          </div>
        )}

        {activeTemplate?.schemaConfig?.allowSafetyFlags && (
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-gray-100">
            <span className="text-xs font-medium text-red-700 flex items-center gap-1">
              <ShieldAlert className="w-3.5 h-3.5" /> Safety Flags:
            </span>
            {SAFETY_FLAG_OPTIONS.map((flag) => (
              <label key={flag} className="flex items-center gap-1 text-xs text-gray-700 capitalize">
                <input
                  disabled={isLocked}
                  type="checkbox"
                  checked={safetyFlags.includes(flag)}
                  onChange={() =>
                    setSafetyFlags((prev) =>
                      prev.includes(flag) ? prev.filter((x) => x !== flag) : [...prev, flag],
                    )
                  }
                />
                {flag}
              </label>
            ))}
          </div>
        )}
      </div>

      {/* A: Assessment */}
      <div className="card p-4 space-y-3">
        <h4 className="font-semibold text-gray-900">A — Assessment</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Comparison with previous session *
            </label>
            <textarea
              disabled={isLocked}
              rows={2}
              className="input w-full text-sm"
              value={comparisonWithPrevious}
              onChange={(e) => setComparisonWithPrevious(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Overall response to therapy *
            </label>
            <textarea
              disabled={isLocked}
              rows={2}
              className="input w-full text-sm"
              value={overallResponse}
              onChange={(e) => setOverallResponse(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Factors affecting performance (comma-separated)
            </label>
            <input
              disabled={isLocked}
              className="input w-full text-sm"
              value={factorsAffecting}
              onChange={(e) => setFactorsAffecting(e.target.value)}
              placeholder="attention, fatigue, sleep..."
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Prognosis / clinical impression
            </label>
            <input
              disabled={isLocked}
              className="input w-full text-sm"
              value={prognosisImpression}
              onChange={(e) => setPrognosisImpression(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* P: Plan */}
      <div className="card p-4 space-y-3">
        <h4 className="font-semibold text-gray-900">P — Plan</h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Targets for next session *
            </label>
            <input
              disabled={isLocked}
              className="input w-full text-sm"
              value={nextSessionTargets}
              onChange={(e) => setNextSessionTargets(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Goal change *</label>
            <select
              disabled={isLocked}
              className="input w-full text-sm"
              value={goalChangeAction}
              onChange={(e) => setGoalChangeAction(e.target.value as GoalChangeAction)}
            >
              <option value="CONTINUE">Continue</option>
              <option value="UPGRADE">Upgrade</option>
              <option value="DOWNGRADE">Downgrade</option>
              <option value="MODIFY">Modify</option>
              <option value="DISCHARGE">Discharge</option>
            </select>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Home program for caregiver</label>
            <textarea
              disabled={isLocked}
              rows={2}
              className="input w-full text-sm"
              value={homeProgram}
              onChange={(e) => setHomeProgram(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <input
              disabled={isLocked}
              className="input w-full text-sm"
              placeholder="Strategy or cueing changes"
              value={strategyCueingChanges}
              onChange={(e) => setStrategyCueingChanges(e.target.value)}
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                disabled={isLocked}
                className="input text-xs"
                placeholder="Frequency / next session date"
                value={frequencyAndNextDate}
                onChange={(e) => setFrequencyAndNextDate(e.target.value)}
              />
              <input
                disabled={isLocked}
                className="input text-xs"
                placeholder="Referrals (with reason)"
                value={referrals}
                onChange={(e) => setReferrals(e.target.value)}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {!isLocked ? (
          <>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave(false)}
              className="btn-secondary"
            >
              {saving ? 'Saving...' : 'Save Draft'}
            </button>
            {h.status === 'SCHEDULED' && (
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave(true)}
                className="btn-secondary"
              >
                Complete Session & Save Draft
              </button>
            )}
            <button
              type="button"
              disabled={signing}
              onClick={handleSignAndLock}
              className="btn-primary"
            >
              <Lock className="w-4 h-4 mr-1.5" />
              {signing ? 'Signing...' : 'Sign & Lock Report'}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setShowAddendumForm(!showAddendumForm)}
            className="btn-secondary"
          >
            <FilePlus className="w-4 h-4 mr-1.5" /> Add Addendum
          </button>
        )}
      </div>

      {/* Addendum Form & List */}
      {showAddendumForm && (
        <form onSubmit={handleAddAddendum} className="card p-4 space-y-3 border border-indigo-200">
          <h4 className="font-semibold text-sm text-gray-900">Add Post-Lock Addendum</h4>
          <input
            required
            className="input w-full text-sm"
            placeholder="Reason for addendum"
            value={addendumReason}
            onChange={(e) => setAddendumReason(e.target.value)}
          />
          <textarea
            required
            rows={2}
            className="input w-full text-sm"
            placeholder="Addendum content"
            value={addendumContent}
            onChange={(e) => setAddendumContent(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-ghost text-xs" onClick={() => setShowAddendumForm(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary text-xs">
              Save Addendum
            </button>
          </div>
        </form>
      )}

      {(activeNote?.addendums?.length || 0) > 0 && (
        <div className="card p-4 space-y-2">
          <h4 className="text-sm font-semibold text-gray-900">Addendums</h4>
          {activeNote?.addendums?.map((ad) => (
            <div key={ad.id} className="p-2.5 rounded bg-gray-50 text-xs space-y-1">
              <div className="font-medium text-gray-800">
                {ad.reason} — {ad.createdBy?.name} ({new Date(ad.createdAt).toLocaleString('en-IN')})
              </div>
              <p className="text-gray-700">{ad.content}</p>
            </div>
          ))}
        </div>
      )}

      {/* Audit History */}
      {showAudit && activeNote && (
        <div className="card p-4 space-y-2">
          <h4 className="text-sm font-semibold text-gray-900">Edit Audit Log</h4>
          {(activeNote.editLogs?.length || 0) === 0 ? (
            <p className="text-xs text-gray-500">No post-creation edits recorded.</p>
          ) : (
            <div className="space-y-1 text-xs">
              {activeNote.editLogs?.map((log) => (
                <div key={log.id} className="flex justify-between border-b border-gray-100 py-1">
                  <span>
                    <strong>{log.field}</strong> edited by {log.editedBy?.name || 'Clinician'}
                  </span>
                  <span className="text-gray-500">{new Date(log.editedAt).toLocaleString('en-IN')}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Caregiver Copy Modal */}
      {caregiverView && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-gray-900">Caregiver Session Summary</h3>
              <button type="button" className="text-sm text-gray-500" onClick={() => setCaregiverView(null)}>
                Close
              </button>
            </div>
            <div className="text-xs text-gray-600">
              {caregiverView.client.name} ({caregiverView.client.patientNumber}) •{' '}
              {new Date(caregiverView.sessionDate).toLocaleDateString('en-IN')} •{' '}
              {caregiverView.clinician?.name}
            </div>
            {caregiverView.activitiesSummary && (
              <div>
                <h4 className="text-xs font-semibold text-gray-700">What we worked on</h4>
                <p className="text-sm text-gray-800">{caregiverView.activitiesSummary}</p>
              </div>
            )}
            {caregiverView.goalsWorkedOn.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold text-gray-700">Goals</h4>
                <ul className="text-sm text-gray-800 list-disc pl-5">
                  {caregiverView.goalsWorkedOn.map((g, i) => (
                    <li key={i}>
                      {g.goalText} {g.accuracyPercent != null ? `(${g.accuracyPercent}%)` : ''} — {g.goalStatus || 'Progressing'}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {caregiverView.homeProgram && (
              <div>
                <h4 className="text-xs font-semibold text-gray-700">Home Program</h4>
                <p className="text-sm text-gray-800">{caregiverView.homeProgram}</p>
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" className="btn-primary text-xs" onClick={() => window.print()}>
                <Printer className="w-3.5 h-3.5 mr-1" /> Print Caregiver Copy
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

