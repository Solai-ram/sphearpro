import { fetchApi, getAccessToken } from '../lib/api';
import type {
  CaregiverSummaryResponse,
  GoalMetricType,
  GoalStatus,
  GroupSessionDetail,
  PeriodicSummaryResponse,
  SessionGoalDataRow,
  SoapDiscipline,
  SoapNoteDetail,
  SoapTemplateMaster,
  SoapTemplateSchemaConfig,
  SoapWorkspaceResponse,
  TherapyLongTermGoal,
  TherapySessionMode,
  TherapyShortTermGoal,
} from '../types/soap';

export const soapApi = {
  // Template Masters
  listTemplates(params?: { therapyTypeId?: string; discipline?: SoapDiscipline; includeInactive?: boolean }): Promise<SoapTemplateMaster[]> {
    const qs = new URLSearchParams();
    if (params?.therapyTypeId) qs.set('therapyTypeId', params.therapyTypeId);
    if (params?.discipline) qs.set('discipline', params.discipline);
    if (params?.includeInactive) qs.set('includeInactive', 'true');
    const q = qs.toString();
    return fetchApi(`/therapy/soap-templates${q ? `?${q}` : ''}`);
  },

  createTemplate(data: {
    name: string;
    discipline?: SoapDiscipline;
    therapyTypeId?: string | null;
    description?: string;
    isDefault?: boolean;
    schemaConfig?: SoapTemplateSchemaConfig;
  }): Promise<SoapTemplateMaster> {
    return fetchApi('/therapy/soap-templates', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateTemplate(
    id: string,
    data: Partial<{
      name: string;
      discipline: SoapDiscipline;
      therapyTypeId: string | null;
      description: string;
      isDefault: boolean;
      isActive: boolean;
      schemaConfig: SoapTemplateSchemaConfig;
    }>,
  ): Promise<SoapTemplateMaster> {
    return fetchApi(`/therapy/soap-templates/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  setDefaultTemplate(id: string): Promise<SoapTemplateMaster> {
    return fetchApi(`/therapy/soap-templates/${id}/set-default`, { method: 'POST' });
  },

  duplicateTemplate(id: string, name?: string): Promise<SoapTemplateMaster> {
    return fetchApi(`/therapy/soap-templates/${id}/duplicate`, {
      method: 'POST',
      body: JSON.stringify({ name }),
    });
  },

  // Case Goals (LTG -> STG)
  listCaseGoals(caseId: string): Promise<TherapyLongTermGoal[]> {
    return fetchApi(`/therapy/cases/${caseId}/goals`);
  },

  createLongTermGoal(
    caseId: string,
    data: {
      discipline?: SoapDiscipline;
      domain: string;
      goalText: string;
      status?: GoalStatus;
      startDate?: string;
      targetDate?: string;
    },
  ): Promise<TherapyLongTermGoal> {
    return fetchApi(`/therapy/cases/${caseId}/goals/ltg`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateLongTermGoal(id: string, data: Partial<TherapyLongTermGoal>): Promise<TherapyLongTermGoal> {
    return fetchApi(`/therapy/goals/ltg/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  deleteLongTermGoal(id: string): Promise<{ deleted: boolean }> {
    return fetchApi(`/therapy/goals/ltg/${id}`, { method: 'DELETE' });
  },

  createShortTermGoal(
    ltgId: string,
    data: {
      discipline?: SoapDiscipline;
      domain?: string;
      goalText: string;
      metricType?: GoalMetricType;
      baselineValue?: number | null;
      baselineText?: string;
      targetValue?: number | null;
      targetConsecutiveSessions?: number | null;
      targetCriterion?: string;
      status?: GoalStatus;
    },
  ): Promise<TherapyShortTermGoal> {
    return fetchApi(`/therapy/goals/ltg/${ltgId}/stg`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateShortTermGoal(id: string, data: Partial<TherapyShortTermGoal>): Promise<TherapyShortTermGoal> {
    return fetchApi(`/therapy/goals/stg/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  deleteShortTermGoal(id: string): Promise<{ deleted: boolean }> {
    return fetchApi(`/therapy/goals/stg/${id}`, { method: 'DELETE' });
  },

  // Structured SOAP Session Notes
  getSessionWorkspace(sessionId: string): Promise<SoapWorkspaceResponse> {
    return fetchApi(`/therapy/sessions/${sessionId}/soap-workspace`);
  },

  saveNote(
    sessionId: string,
    data: {
      noteId?: string;
      templateId?: string | null;
      status?: 'DRAFT' | 'IN_REVIEW';
      discipline?: SoapDiscipline | null;
      sessionMode?: TherapySessionMode | null;
      durationMinutes?: number | null;
      actualDurationMinutes?: number | null;
      reportedBy?: string | null;
      homePracticeStatus?: string | null;
      subjectiveData?: Record<string, any> | null;
      objectiveData?: Record<string, any> | null;
      assessmentData?: Record<string, any> | null;
      planData?: Record<string, any> | null;
      goalChangeAction?: string | null;
      safetyFlags?: string[] | Record<string, any> | null;
      goalData?: SessionGoalDataRow[];
      completeSession?: boolean;
    },
  ): Promise<SoapNoteDetail> {
    return fetchApi(`/therapy/sessions/${sessionId}/soap-notes`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  signNote(noteId: string): Promise<SoapNoteDetail> {
    return fetchApi(`/therapy/soap-notes/${noteId}/sign`, { method: 'POST' });
  },

  addAddendum(noteId: string, data: { reason: string; content: string }): Promise<SoapNoteDetail> {
    return fetchApi(`/therapy/soap-notes/${noteId}/addendum`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  generateDraftFromText(
    sessionId: string,
    data: { text: string; templateId?: string | null; noteId?: string },
  ): Promise<SoapNoteDetail> {
    return fetchApi(`/therapy/sessions/${sessionId}/soap-draft-from-text`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async generateDraftFromAudio(
    sessionId: string,
    audio: Blob,
    opts?: { languageCode?: string; templateId?: string | null; noteId?: string },
  ): Promise<SoapNoteDetail> {
    const form = new FormData();
    form.append('file', audio, 'soap-voice-note.webm');
    const qs = new URLSearchParams();
    if (opts?.languageCode) qs.set('languageCode', opts.languageCode);
    if (opts?.templateId) qs.set('templateId', opts.templateId);
    if (opts?.noteId) qs.set('noteId', opts.noteId);
    const token = getAccessToken();
    const res = await fetch(
      `/api/therapy/sessions/${sessionId}/soap-draft-from-audio${qs.toString() ? `?${qs.toString()}` : ''}`,
      {
        method: 'POST',
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: form,
      },
    );
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error(data?.message || 'Voice-to-SOAP extraction failed');
    return data;
  },

  // Group Sessions
  listGroupSessions(): Promise<GroupSessionDetail[]> {
    return fetchApi('/therapy/group-sessions');
  },

  createGroupSession(data: {
    title: string;
    therapyTypeId?: string | null;
    doctorId?: string | null;
    scheduledAt: string;
    durationMinutes?: number;
    participantCaseIds: string[];
    sharedActivities?: string;
  }): Promise<GroupSessionDetail> {
    return fetchApi('/therapy/group-sessions', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getGroupSession(groupId: string): Promise<GroupSessionDetail> {
    return fetchApi(`/therapy/group-sessions/${groupId}`);
  },

  updateGroupSharedContent(
    groupId: string,
    data: { sharedActivities?: string; sharedPeerInteraction?: string; applyToDraftNotes?: boolean },
  ): Promise<GroupSessionDetail> {
    return fetchApi(`/therapy/group-sessions/${groupId}/shared`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  // Reports & Caregiver Summary
  getPeriodicSummary(
    caseId: string,
    params?: { fromDate?: string; toDate?: string; reportType?: 'PROGRESS_REVIEW' | 'DISCHARGE_SUMMARY' },
  ): Promise<PeriodicSummaryResponse> {
    const qs = new URLSearchParams();
    if (params?.fromDate) qs.set('fromDate', params.fromDate);
    if (params?.toDate) qs.set('toDate', params.toDate);
    if (params?.reportType) qs.set('reportType', params.reportType);
    const q = qs.toString();
    return fetchApi(`/therapy/cases/${caseId}/periodic-summary${q ? `?${q}` : ''}`);
  },

  exportCaseSoapJson(caseId: string): Promise<unknown> {
    return fetchApi(`/therapy/cases/${caseId}/soap-export`);
  },

  getCaregiverSummary(noteId: string): Promise<CaregiverSummaryResponse> {
    return fetchApi(`/therapy/soap-notes/${noteId}/caregiver-summary`);
  },
};

