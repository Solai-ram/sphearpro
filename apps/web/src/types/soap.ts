export type SoapDiscipline =
  | 'SPEECH_LANGUAGE'
  | 'OCCUPATIONAL_THERAPY'
  | 'PHYSIOTHERAPY'
  | 'SPECIAL_EDUCATION'
  | 'BEHAVIOUR_THERAPY'
  | 'CUSTOM';

export type SoapNoteStatus = 'DRAFT' | 'IN_REVIEW' | 'SIGNED_LOCKED' | 'ADDENDUM';
export type TherapySessionMode = 'INDIVIDUAL' | 'GROUP' | 'TELE' | 'HOME_VISIT';
export type GoalMetricType =
  | 'TRIALS_CORRECT'
  | 'OPPORTUNITIES'
  | 'SAMPLE_PERCENTAGE'
  | 'DURATION'
  | 'MEASUREMENT_WITH_UNIT'
  | 'RATING_SCALE'
  | 'COUNT'
  | 'TASK_ANALYSIS'
  | 'RATE';
export type GoalStatus = 'ACTIVE' | 'ACHIEVED' | 'ON_HOLD' | 'DISCONTINUED';
export type SessionGoalStatus = 'ACHIEVED' | 'PROGRESSING' | 'PLATEAU' | 'REGRESSED' | 'NOT_ADDRESSED';
export type PromptLevel = 'INDEPENDENT' | 'VERBAL' | 'GESTURAL' | 'MODEL' | 'PHYSICAL';
export type SoapReporterType = 'PARENT' | 'CAREGIVER' | 'TEACHER' | 'CLIENT';
export type HomePracticeStatus = 'YES' | 'PARTIAL' | 'NO';
export type GoalChangeAction = 'CONTINUE' | 'UPGRADE' | 'DOWNGRADE' | 'MODIFY' | 'DISCHARGE';

export interface SoapTemplateFieldDef {
  key: string;
  label: string;
  type:
    | 'text'
    | 'textarea'
    | 'select'
    | 'multiselect'
    | 'number'
    | 'boolean'
    | 'tags'
    | 'abc_record'
    | 'device_list'
    | 'safety_flags';
  options?: string[];
  unit?: string;
  required?: boolean;
  placeholder?: string;
}

export interface SoapTemplateSchemaConfig {
  sharedSubjectiveFields: SoapTemplateFieldDef[];
  objectiveDomains: string[];
  disciplineObjectiveFields: SoapTemplateFieldDef[];
  sharedAssessmentFields: SoapTemplateFieldDef[];
  sharedPlanFields: SoapTemplateFieldDef[];
  supportedMetricTypes: GoalMetricType[];
  allowSafetyFlags?: boolean;
  allowAbcRecords?: boolean;
  allowTeleFields?: boolean;
}

export interface SoapTemplateMaster {
  id: string;
  clinicId: string;
  therapyTypeId?: string | null;
  therapyType?: { id: string; name: string } | null;
  name: string;
  discipline: SoapDiscipline;
  description?: string | null;
  isDefault: boolean;
  isActive: boolean;
  version: number;
  schemaConfig: SoapTemplateSchemaConfig;
  createdAt: string;
  updatedAt: string;
}

export interface TherapyShortTermGoal {
  id: string;
  parentLtgId: string;
  therapyCaseId: string;
  patientId: string;
  discipline: SoapDiscipline;
  domain: string;
  goalText: string;
  metricType: GoalMetricType;
  baselineValue?: number | string | null;
  baselineText?: string | null;
  targetValue?: number | string | null;
  targetConsecutiveSessions?: number | null;
  targetCriterion?: string | null;
  status: GoalStatus;
  startDate?: string | null;
  targetDate?: string | null;
  sessionGoalData?: SessionGoalDataRow[];
}

export interface TherapyLongTermGoal {
  id: string;
  therapyCaseId: string;
  patientId: string;
  discipline: SoapDiscipline;
  domain: string;
  goalText: string;
  status: GoalStatus;
  startDate?: string | null;
  targetDate?: string | null;
  shortTermGoals: TherapyShortTermGoal[];
}

export interface TaskAnalysisStep {
  step: string;
  assistLevel: PromptLevel;
}

export interface SessionGoalDataRow {
  id?: string;
  sessionId?: string;
  goalId: string;
  goal?: {
    id: string;
    goalText: string;
    metricType: GoalMetricType;
    domain: string;
    baselineValue?: number | string | null;
    targetValue?: number | string | null;
    targetCriterion?: string | null;
  };
  trialsTotal?: number | null;
  trialsCorrect?: number | null;
  reportedAccuracyPercent?: number | null;
  accuracyPercent?: number | string | null;
  promptLevel?: PromptLevel | null;
  promptBreakdown?: Record<string, unknown> | null;
  durationSeconds?: number | null;
  measuredValue?: number | string | null;
  measuredUnit?: string | null;
  instrument?: string | null;
  ratingScaleData?: Record<string, unknown> | null;
  countValue?: number | null;
  rateValue?: number | string | null;
  rateUnit?: string | null;
  taskAnalysisSteps?: TaskAnalysisStep[] | null;
  goalStatus?: SessionGoalStatus | null;
  notes?: string | null;
  calculated?: {
    previousValue: number | null;
    changeFromPrevious: number | null;
    changeFromBaseline: number | null;
    trend: 'IMPROVING' | 'STABLE' | 'DECLINING' | 'INSUFFICIENT_DATA';
    consecutiveMasteryCount: number;
    masteryCriterionMet: boolean;
  };
}

export interface SoapSessionHeader {
  sessionId: string;
  therapyCaseId: string;
  caseTitle: string;
  diagnosis?: string | null;
  client: {
    id: string;
    name: string;
    patientNumber: string;
    age?: string | null;
    gender?: string | null;
  };
  therapyType?: { id: string; name: string } | null;
  clinician?: {
    id: string;
    name: string;
    staffType?: string;
    qualification?: string | null;
  } | null;
  scheduledAt: string;
  durationMinutes: number;
  actualDurationMinutes?: number | null;
  sessionNumber: number;
  sessionMode: TherapySessionMode;
  groupSessionId?: string | null;
  attendance?: string | null;
  status: string;
}

export interface SoapNoteDetail {
  id: string;
  sessionId: string;
  templateId?: string | null;
  templateVersion?: number | null;
  template?: { id: string; name: string; discipline: SoapDiscipline; version: number } | null;
  status: SoapNoteStatus;
  discipline?: SoapDiscipline | null;
  sessionMode?: TherapySessionMode | null;
  reportedBy?: SoapReporterType | null;
  homePracticeStatus?: HomePracticeStatus | null;
  subjectiveData?: Record<string, any> | null;
  objectiveData?: Record<string, any> | null;
  assessmentData?: Record<string, any> | null;
  planData?: Record<string, any> | null;
  goalChangeAction?: GoalChangeAction | null;
  safetyFlags?: string[] | Record<string, any> | null;
  isAiDraft: boolean;
  aiReviewed: boolean;
  rawTranscript?: string | null;
  transcriptSegments?: Array<{ field: string; quote: string }> | null;
  flaggedMissingFields?: string[] | null;
  confidenceFlags?: Array<{ field: string; reason: string }> | null;
  aiMismatchFlags?: Array<{ goalId: string; message: string }> | null;
  signedAt?: string | null;
  lockedAt?: string | null;
  authoredBy?: { id: string; name: string; staffType?: string; qualification?: string | null };
  signedBy?: { id: string; name: string; staffType?: string; qualification?: string | null } | null;
  goalData: SessionGoalDataRow[];
  editLogs?: Array<{
    id: string;
    field: string;
    oldValue: unknown;
    newValue: unknown;
    editedAt: string;
    editedBy?: { id: string; name: string };
  }>;
  addendums?: Array<{
    id: string;
    reason: string;
    content: string;
    createdAt: string;
    createdBy?: { id: string; name: string };
  }>;
  header?: SoapSessionHeader;
  createdAt: string;
}

export interface SoapWorkspaceResponse {
  header: SoapSessionHeader;
  template: SoapTemplateMaster | null;
  goals: TherapyLongTermGoal[];
  notes: SoapNoteDetail[];
}

export interface GroupSessionDetail {
  id: string;
  title: string;
  therapyTypeId?: string | null;
  therapyType?: { id: string; name: string } | null;
  doctorId?: string | null;
  doctor?: { id: string; name: string; qualification?: string | null } | null;
  scheduledAt: string;
  durationMinutes?: number | null;
  sharedActivities?: string | null;
  sharedPeerInteraction?: string | null;
  status: string;
  sessions: Array<{
    id: string;
    status: string;
    therapyCase: {
      id: string;
      title: string;
      patient: { id: string; name: string; patientNumber: string };
    };
    notes: Array<{ id: string; status: SoapNoteStatus; signedAt?: string | null; isAiDraft: boolean }>;
  }>;
}

export interface PeriodicSummaryResponse {
  reportType: 'PROGRESS_REVIEW' | 'DISCHARGE_SUMMARY';
  generatedAt: string;
  case: {
    id: string;
    title: string;
    status: string;
    diagnosis?: string | null;
    patient: { id: string; name: string; patientNumber: string; dob?: string | null; gender?: string | null };
    therapist: { id: string; name: string; qualification?: string | null };
  };
  attendance: {
    totalScheduled: number;
    attended: number;
    cancelled: number;
    noShow: number;
    attendancePercent: number;
  };
  goalProgressTable: Array<{
    goalId: string;
    parentLtg: { id: string; goalText: string; domain: string };
    domain: string;
    goalText: string;
    metricType: GoalMetricType;
    baselineValue: number | null;
    baselineText?: string | null;
    targetValue: number | null;
    targetCriterion?: string | null;
    status: GoalStatus;
    currentValue: number | null;
    previousValue: number | null;
    changeFromPrevious: number | null;
    changeFromBaseline: number | null;
    trend: 'IMPROVING' | 'STABLE' | 'DECLINING' | 'INSUFFICIENT_DATA';
    consecutiveMasteryCount: number;
    masteryCriterionMet: boolean;
    series: Array<{ sessionId: string; date: string; value: number; goalStatus?: string | null }>;
  }>;
  latestTherapistNotes?: {
    id: string;
    signedAt?: string | null;
    assessmentData?: Record<string, any> | null;
    planData?: Record<string, any> | null;
    progress?: string | null;
    nextPlan?: string | null;
  } | null;
}

export interface CaregiverSummaryResponse {
  noteId: string;
  status: SoapNoteStatus;
  sessionDate: string;
  sessionMode: TherapySessionMode;
  client: { id: string; name: string; patientNumber: string };
  clinician?: { name: string; qualification?: string | null } | null;
  signedAt?: string | null;
  activitiesSummary?: string | null;
  progressSummary?: string | null;
  goalsWorkedOn: Array<{
    domain?: string;
    goalText?: string;
    goalStatus?: SessionGoalStatus | null;
    accuracyPercent?: number | null;
  }>;
  homeProgram?: string | null;
  nextSessionDate?: string | null;
}

