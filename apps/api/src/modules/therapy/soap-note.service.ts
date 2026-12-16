import {
  Injectable,
  Inject,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import {
  GoalChangeAction,
  HomePracticeStatus,
  PromptLevel,
  SessionGoalStatus,
  SoapDiscipline,
  SoapNoteStatus,
  SoapReporterType,
  TherapySessionMode,
} from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { AiService } from '../ai/ai.service';
import { SoapTemplateService } from './soap-template.service';
import {
  TaskAnalysisStep,
  calculateAccuracyPercent,
  calculateTaskAnalysisSummary,
  computeGoalComparisonAndTrend,
  detectAccuracyMismatch,
} from './soap-calculations';

export interface SessionGoalDataInput {
  goalId: string;
  trialsTotal?: number | null;
  trialsCorrect?: number | null;
  reportedAccuracyPercent?: number | null;
  promptLevel?: PromptLevel | null;
  promptBreakdown?: Record<string, unknown> | null;
  durationSeconds?: number | null;
  measuredValue?: number | null;
  measuredUnit?: string | null;
  instrument?: string | null;
  ratingScaleData?: Record<string, unknown> | null;
  countValue?: number | null;
  rateValue?: number | null;
  rateUnit?: string | null;
  taskAnalysisSteps?: TaskAnalysisStep[] | null;
  goalStatus?: SessionGoalStatus | null;
  notes?: string | null;
}

export interface SaveSoapNoteInput {
  noteId?: string;
  templateId?: string | null;
  status?: 'DRAFT' | 'IN_REVIEW';
  discipline?: SoapDiscipline | null;
  sessionMode?: TherapySessionMode | null;
  durationMinutes?: number | null;
  actualDurationMinutes?: number | null;
  reportedBy?: SoapReporterType | null;
  homePracticeStatus?: HomePracticeStatus | null;
  subjectiveData?: Record<string, any> | null;
  objectiveData?: Record<string, any> | null;
  assessmentData?: Record<string, any> | null;
  planData?: Record<string, any> | null;
  goalChangeAction?: GoalChangeAction | null;
  safetyFlags?: string[] | Record<string, any> | null;
  goalData?: SessionGoalDataInput[];
  isAiDraft?: boolean;
  aiReviewed?: boolean;
  rawTranscript?: string | null;
  transcriptSegments?: unknown[] | null;
  flaggedMissingFields?: string[] | null;
  confidenceFlags?: unknown[] | null;
  completeSession?: boolean;
}

function isNonEmptyText(value: unknown): boolean {
  return typeof value === 'string' && value.trim().length > 0;
}

function anyListedValue(value: unknown): boolean {
  if (Array.isArray(value)) return value.some((entry) => isNonEmptyText(entry));
  return isNonEmptyText(value);
}

/** True only when the clinician typed real clinical content (auto labels do not count). */
function hasStructuredClinicalContent(data: {
  subjectiveData?: Record<string, any> | null;
  objectiveData?: Record<string, any> | null;
  assessmentData?: Record<string, any> | null;
  planData?: Record<string, any> | null;
  safetyFlags?: string[] | Record<string, any> | null;
  goalData?: SessionGoalDataInput[];
}) {
  const s = data.subjectiveData || {};
  const o = data.objectiveData || {};
  const a = data.assessmentData || {};
  const p = data.planData || {};
  if (isNonEmptyText(s.generalState) || isNonEmptyText(s.arrivalState) || isNonEmptyText(s.homePracticeDetail)) return true;
  if (anyListedValue(s.newConcerns)) return true;
  if (isNonEmptyText(o.domainObservations) || isNonEmptyText(o.behaviourEngagement) || isNonEmptyText(o.functionalOutcome)) return true;
  if (anyListedValue(o.activities)) return true;
  if (isNonEmptyText(a.comparisonWithPrevious) || isNonEmptyText(a.overallResponse)) return true;
  if (anyListedValue(a.factorsAffectingPerformance)) return true;
  if (isNonEmptyText(p.nextSessionTargets) || isNonEmptyText(p.homeProgram)) return true;
  if (anyListedValue(p.referrals)) return true;
  if (Array.isArray(data.goalData)) {
    for (const g of data.goalData) {
      if (
        g.trialsTotal != null ||
        g.trialsCorrect != null ||
        g.promptLevel != null ||
        g.measuredValue != null ||
        g.countValue != null ||
        g.rateValue != null ||
        isNonEmptyText(g.notes)
      ) {
        return true;
      }
    }
  }
  if (data.safetyFlags) {
    if (Array.isArray(data.safetyFlags) ? data.safetyFlags.length > 0 : Object.values(data.safetyFlags).some(Boolean)) {
      return true;
    }
  }
  return false;
}

function noteRecordHasContent(note: any): boolean {
  return (
    [note.subjective, note.objective, note.activities, note.observations, note.progress, note.challenges, note.nextPlan].some(
      isNonEmptyText,
    ) ||
    hasStructuredClinicalContent({
      subjectiveData: note.subjectiveData,
      objectiveData: note.objectiveData,
      assessmentData: note.assessmentData,
      planData: note.planData,
      safetyFlags: note.safetyFlags,
      goalData: Array.isArray(note.goalData) ? (note.goalData as any[]) : [],
    })
  );
}

function computeAgeLabel(dob?: Date | string | null): string | null {
  if (!dob) return null;
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return null;
  const now = new Date();
  let years = now.getFullYear() - birth.getFullYear();
  let months = now.getMonth() - birth.getMonth();
  if (now.getDate() < birth.getDate()) months--;
  if (months < 0) {
    years--;
    months += 12;
  }
  if (years < 1) return `${Math.max(0, months)} months`;
  if (years < 6 && months > 0) return `${years} yrs ${months} mos`;
  return `${years} yrs`;
}

function extractMetricValue(row: {
  accuracyPercent?: any;
  durationSeconds?: number | null;
  measuredValue?: any;
  countValue?: number | null;
  rateValue?: any;
  taskAnalysisSteps?: any;
}): number | null {
  if (row.accuracyPercent !== null && row.accuracyPercent !== undefined) {
    return Number(row.accuracyPercent);
  }
  if (row.measuredValue !== null && row.measuredValue !== undefined) {
    return Number(row.measuredValue);
  }
  if (row.rateValue !== null && row.rateValue !== undefined) {
    return Number(row.rateValue);
  }
  if (row.durationSeconds !== null && row.durationSeconds !== undefined) {
    return row.durationSeconds;
  }
  if (row.countValue !== null && row.countValue !== undefined) {
    return row.countValue;
  }
  if (Array.isArray(row.taskAnalysisSteps) && row.taskAnalysisSteps.length > 0) {
    return calculateTaskAnalysisSummary(row.taskAnalysisSteps).percentIndependent;
  }
  return null;
}

@Injectable()
export class SoapNoteService {
  constructor(
    @Inject('PRISMA_CLIENT') private prisma: any,
    private auditService: AuditService,
    private soapTemplateService: SoapTemplateService,
    private aiService: AiService,
  ) {}

  private async requireStaffForUser(userId: string, clinicId: string) {
    const staff = await this.prisma.staffProfile.findFirst({
      where: { userId, clinicId },
      select: { id: true, name: true, staffType: true, qualification: true },
    });
    if (!staff) {
      throw new BadRequestException('No staff profile is linked to this user');
    }
    return staff;
  }

  private async requireSession(sessionId: string, clinicId: string) {
    const session = await this.prisma.therapySession.findFirst({
      where: { id: sessionId, clinicId },
      include: {
        therapyCase: {
          include: {
            patient: {
              select: {
                id: true,
                name: true,
                patientNumber: true,
                dateOfBirth: true,
                gender: true,
                phone: true,
              },
            },
            therapist: {
              select: { id: true, name: true, staffType: true, qualification: true },
            },
          },
        },
        patientPackage: {
          include: {
            package: { include: { therapyType: true } },
          },
        },
        therapist: {
          select: { id: true, name: true, staffType: true, qualification: true },
        },
        doctor: {
          select: { id: true, name: true, staffType: true, qualification: true },
        },
        attendance: true,
        groupSession: true,
      },
    });
    if (!session) throw new NotFoundException('Therapy session not found');
    return session;
  }

  async getSessionHeader(sessionId: string, clinicId: string) {
    const session = await this.requireSession(sessionId, clinicId);
    const sessionNumber = await this.prisma.therapySession.count({
      where: {
        clinicId,
        therapyCaseId: session.therapyCaseId,
        scheduledAt: { lte: session.scheduledAt },
      },
    });

    const therapyType = session.patientPackage?.package?.therapyType ?? null;
    const clinician = session.doctor ?? session.therapist;

    return {
      sessionId: session.id,
      therapyCaseId: session.therapyCaseId,
      caseTitle: session.therapyCase.title,
      diagnosis: session.therapyCase.assessment ?? null,
      client: {
        id: session.therapyCase.patient.id,
        name: session.therapyCase.patient.name,
        patientNumber: session.therapyCase.patient.patientNumber,
        age: computeAgeLabel(session.therapyCase.patient.dateOfBirth),
        gender: session.therapyCase.patient.gender,
      },
      therapyType: therapyType ? { id: therapyType.id, name: therapyType.name } : null,
      clinician: clinician
        ? {
            id: clinician.id,
            name: clinician.name,
            staffType: clinician.staffType,
            qualification: clinician.qualification,
          }
        : null,
      scheduledAt: session.scheduledAt,
      durationMinutes: session.durationMinutes ?? 40,
      actualDurationMinutes: session.actualDurationMinutes ?? null,
      sessionNumber,
      sessionMode: session.sessionMode,
      groupSessionId: session.groupSessionId ?? null,
      attendance: session.attendance?.status ?? null,
      status: session.status,
    };
  }

  async getSessionSoapWorkspace(sessionId: string, clinicId: string) {
    const header = await this.getSessionHeader(sessionId, clinicId);
    const template = await this.soapTemplateService.resolveDefaultTemplate(clinicId, {
      therapyTypeId: header.therapyType?.id ?? null,
    });

    const goals = await this.prisma.therapyLongTermGoal.findMany({
      where: { clinicId, therapyCaseId: header.therapyCaseId },
      orderBy: { createdAt: 'asc' },
      include: {
        shortTermGoals: {
          orderBy: { createdAt: 'asc' },
          include: {
            sessionGoalData: {
              where: { sessionId: { not: sessionId } },
              orderBy: { createdAt: 'desc' },
              take: 5,
            },
          },
        },
      },
    });

    const notes = await this.prisma.therapyNote.findMany({
      where: { sessionId },
      orderBy: { createdAt: 'desc' },
      include: {
        authoredBy: { select: { id: true, name: true, staffType: true } },
        signedBy: { select: { id: true, name: true, staffType: true, qualification: true } },
        goalData: {
          include: {
            goal: { select: { id: true, goalText: true, metricType: true, domain: true, targetCriterion: true } },
          },
        },
        editLogs: {
          orderBy: { editedAt: 'desc' },
          include: { editedBy: { select: { id: true, name: true } } },
        },
        addendums: {
          orderBy: { createdAt: 'asc' },
          include: { createdBy: { select: { id: true, name: true } } },
        },
      },
    });

    return {
      header,
      template,
      goals,
      notes,
    };
  }

  private buildLegacyTextFields(data: SaveSoapNoteInput) {
    const s = data.subjectiveData || {};
    const o = data.objectiveData || {};
    const a = data.assessmentData || {};
    const p = data.planData || {};

    const subjective = [
      data.reportedBy ? `Reported by: ${data.reportedBy}` : null,
      s.generalState,
      data.homePracticeStatus ? `Home practice: ${data.homePracticeStatus}${s.homePracticeDetail ? ` — ${s.homePracticeDetail}` : ''}` : null,
      s.arrivalState,
      s.newConcerns,
    ]
      .filter(Boolean)
      .join(' | ');

    const activities = typeof o.activities === 'string' ? o.activities : undefined;
    const objective = [o.domainObservations, o.behaviourEngagement, o.functionalOutcome]
      .filter(Boolean)
      .join(' | ');
    const progress = [a.comparisonWithPrevious, a.overallResponse].filter(Boolean).join(' | ');
    const challenges = Array.isArray(a.factorsAffectingPerformance)
      ? a.factorsAffectingPerformance.join(', ')
      : undefined;
    const nextPlan = [p.nextSessionTargets, p.homeProgram, p.referrals].filter(Boolean).join(' | ');

    return {
      subjective: subjective || undefined,
      objective: objective || undefined,
      activities: activities || undefined,
      observations: typeof o.behaviourEngagement === 'string' ? o.behaviourEngagement : undefined,
      progress: progress || undefined,
      challenges: challenges || undefined,
      nextPlan: nextPlan || undefined,
    };
  }

  async saveStructuredNote(
    sessionId: string,
    clinicId: string,
    data: SaveSoapNoteInput,
    userId?: string,
  ) {
    if (!userId) throw new BadRequestException('Authenticated user required');
    const staff = await this.requireStaffForUser(userId, clinicId);
    const session = await this.requireSession(sessionId, clinicId);

    if (data.completeSession && !data.isAiDraft && !hasStructuredClinicalContent(data)) {
      throw new BadRequestException('Add at least one SOAP field before completing the session');
    }

    // Prevent editing a locked note
    let existingNote: any = null;
    if (data.noteId) {
      existingNote = await this.prisma.therapyNote.findFirst({
        where: { id: data.noteId, sessionId },
      });
      if (!existingNote) throw new NotFoundException('SOAP note not found');
      if (existingNote.status === 'SIGNED_LOCKED' || existingNote.status === 'ADDENDUM') {
        throw new BadRequestException('Signed note is locked. Add an addendum instead.');
      }
    }

    // Resolve template if provided or fallback to session therapyType default
    const therapyTypeId = session.patientPackage?.package?.therapyType?.id ?? null;
    const template = data.templateId
      ? await this.soapTemplateService.getTemplate(data.templateId, clinicId)
      : await this.soapTemplateService.resolveDefaultTemplate(clinicId, {
          therapyTypeId,
          discipline: data.discipline ?? undefined,
        });

    const nextStatus: SoapNoteStatus = data.status === 'IN_REVIEW' ? 'IN_REVIEW' : 'DRAFT';
    const legacy = this.buildLegacyTextFields(data);
    const aiMismatchFlags: Array<{ goalId: string; message: string }> = [];

    // Validate & calculate goalData in code
    const preparedGoals: Array<{
      goalId: string;
      trialsTotal: number | null;
      trialsCorrect: number | null;
      accuracyPercent: number | null;
      promptLevel: PromptLevel | null;
      promptBreakdown: any;
      durationSeconds: number | null;
      measuredValue: number | null;
      measuredUnit: string | null;
      instrument: string | null;
      ratingScaleData: any;
      countValue: number | null;
      rateValue: number | null;
      rateUnit: string | null;
      taskAnalysisSteps: any;
      goalStatus: SessionGoalStatus | null;
      notes: string | null;
    }> = [];

    if (Array.isArray(data.goalData)) {
      for (const item of data.goalData) {
        let accuracyPercent: number | null = null;
        try {
          accuracyPercent = calculateAccuracyPercent(item.trialsCorrect, item.trialsTotal);
        } catch (err) {
          throw new BadRequestException(err instanceof Error ? err.message : 'Invalid trial counts');
        }

        if (item.taskAnalysisSteps && accuracyPercent === null) {
          const ta = calculateTaskAnalysisSummary(item.taskAnalysisSteps);
          accuracyPercent = ta.percentIndependent;
        }

        if (detectAccuracyMismatch(item.reportedAccuracyPercent, accuracyPercent)) {
          aiMismatchFlags.push({
            goalId: item.goalId,
            message: `Reported accuracy (${item.reportedAccuracyPercent}%) disagrees with calculated accuracy (${accuracyPercent}%)`,
          });
        }

        preparedGoals.push({
          goalId: item.goalId,
          trialsTotal: item.trialsTotal ?? null,
          trialsCorrect: item.trialsCorrect ?? null,
          accuracyPercent,
          promptLevel: item.promptLevel ?? null,
          promptBreakdown: item.promptBreakdown ?? null,
          durationSeconds: item.durationSeconds ?? null,
          measuredValue: item.measuredValue ?? null,
          measuredUnit: item.measuredUnit ?? null,
          instrument: item.instrument ?? null,
          ratingScaleData: item.ratingScaleData ?? null,
          countValue: item.countValue ?? null,
          rateValue: item.rateValue ?? null,
          rateUnit: item.rateUnit ?? null,
          taskAnalysisSteps: item.taskAnalysisSteps ?? null,
          goalStatus: item.goalStatus ?? null,
          notes: item.notes ?? null,
        });
      }
    }

    const note = await this.prisma.$transaction(async (tx: any) => {
      if (data.sessionMode !== undefined || data.durationMinutes !== undefined || data.actualDurationMinutes !== undefined) {
        await tx.therapySession.update({
          where: { id: sessionId },
          data: {
            ...(data.sessionMode !== undefined ? { sessionMode: data.sessionMode } : {}),
            ...(data.durationMinutes !== undefined ? { durationMinutes: data.durationMinutes } : {}),
            ...(data.actualDurationMinutes !== undefined
              ? { actualDurationMinutes: data.actualDurationMinutes }
              : {}),
          },
        });
      }

      if (data.completeSession && session.status === 'SCHEDULED') {
        const existingAttendance = await tx.therapyAttendance.findUnique({ where: { sessionId } });
        await tx.therapyAttendance.upsert({
          where: { sessionId },
          create: { sessionId, status: 'PRESENT', markedBy: userId },
          update: { status: 'PRESENT', markedBy: userId },
        });
        await tx.therapySession.update({
          where: { id: sessionId },
          data: { status: 'COMPLETED' },
        });
        // Count the used session on the package once, when attendance becomes PRESENT.
        if (session.patientPackageId && existingAttendance?.status !== 'PRESENT') {
          await tx.patientPackage.update({
            where: { id: session.patientPackageId },
            data: { usedSessions: { increment: 1 } },
          });
        }
      }

      const notePayload = {
        clinicId,
        templateId: template?.id ?? existingNote?.templateId ?? null,
        templateVersion: template?.version ?? existingNote?.templateVersion ?? null,
        templateSnapshot: template?.schemaConfig ?? existingNote?.templateSnapshot ?? null,
        status: nextStatus,
        discipline: data.discipline ?? template?.discipline ?? existingNote?.discipline ?? null,
        sessionMode: data.sessionMode ?? session.sessionMode,
        reportedBy: data.reportedBy ?? existingNote?.reportedBy ?? null,
        homePracticeStatus: data.homePracticeStatus ?? existingNote?.homePracticeStatus ?? null,
        subjective: legacy.subjective ?? existingNote?.subjective ?? null,
        objective: legacy.objective ?? existingNote?.objective ?? null,
        activities: legacy.activities ?? existingNote?.activities ?? null,
        observations: legacy.observations ?? existingNote?.observations ?? null,
        progress: legacy.progress ?? existingNote?.progress ?? null,
        challenges: legacy.challenges ?? existingNote?.challenges ?? null,
        nextPlan: legacy.nextPlan ?? existingNote?.nextPlan ?? null,
        subjectiveData: data.subjectiveData ?? existingNote?.subjectiveData ?? null,
        objectiveData: data.objectiveData ?? existingNote?.objectiveData ?? null,
        assessmentData: data.assessmentData ?? existingNote?.assessmentData ?? null,
        planData: data.planData ?? existingNote?.planData ?? null,
        goalChangeAction: data.goalChangeAction ?? existingNote?.goalChangeAction ?? null,
        safetyFlags: data.safetyFlags ?? existingNote?.safetyFlags ?? null,
        isAiDraft: data.isAiDraft ?? existingNote?.isAiDraft ?? false,
        aiReviewed: data.aiReviewed ?? existingNote?.aiReviewed ?? false,
        rawTranscript: data.rawTranscript ?? existingNote?.rawTranscript ?? null,
        transcriptSegments: data.transcriptSegments ?? existingNote?.transcriptSegments ?? null,
        flaggedMissingFields: data.flaggedMissingFields ?? existingNote?.flaggedMissingFields ?? null,
        confidenceFlags: data.confidenceFlags ?? existingNote?.confidenceFlags ?? null,
        aiMismatchFlags: aiMismatchFlags.length > 0 ? aiMismatchFlags : existingNote?.aiMismatchFlags ?? null,
      };

      let saved: any;
      if (existingNote) {
        saved = await tx.therapyNote.update({
          where: { id: existingNote.id },
          data: notePayload,
        });

        const auditedFields = [
          'status',
          'reportedBy',
          'homePracticeStatus',
          'subjectiveData',
          'objectiveData',
          'assessmentData',
          'planData',
          'goalChangeAction',
          'safetyFlags',
        ] as const;
        for (const field of auditedFields) {
          const oldVal = existingNote[field] ?? null;
          const newVal = saved[field] ?? null;
          if (JSON.stringify(oldVal) !== JSON.stringify(newVal)) {
            await tx.therapyNoteEditLog.create({
              data: {
                noteId: saved.id,
                editedById: staff.id,
                field,
                oldValue: oldVal,
                newValue: newVal,
              },
            });
          }
        }
      } else {
        saved = await tx.therapyNote.create({
          data: {
            ...notePayload,
            sessionId,
            therapistId: session.therapistId,
            authoredById: staff.id,
          },
        });
      }

      if (Array.isArray(data.goalData)) {
        for (const g of preparedGoals) {
          await tx.sessionGoalData.upsert({
            where: { sessionId_goalId: { sessionId, goalId: g.goalId } },
            create: { clinicId, sessionId, noteId: saved.id, ...g },
            update: { noteId: saved.id, ...g },
          });
        }
      }

      return saved;
    });

    const activeSafetyFlags = Array.isArray(data.safetyFlags)
      ? data.safetyFlags
      : data.safetyFlags && typeof data.safetyFlags === 'object'
        ? Object.entries(data.safetyFlags)
            .filter(([, v]) => Boolean(v))
            .map(([k]) => k)
        : [];
    if (activeSafetyFlags.length > 0) {
      await this.auditService.log({
        clinicId,
        actorId: userId,
        actorType: 'user',
        action: 'SOAP_SAFETY_FLAG_RAISED',
        entityType: 'TherapyNote',
        entityId: note.id,
        result: 'SUCCESS',
        metadata: { sessionId, patientId: session.therapyCase.patient.id, flags: activeSafetyFlags },
      });
    }

    return this.getNoteWithDetails(note.id, clinicId);
  }

  async signAndLockNote(noteId: string, clinicId: string, userId?: string) {
    if (!userId) throw new BadRequestException('Authenticated user required');
    const staff = await this.requireStaffForUser(userId, clinicId);

    const existing = await this.prisma.therapyNote.findFirst({
      where: { id: noteId, session: { clinicId } },
      include: { goalData: true, session: true },
    });
    if (!existing) throw new NotFoundException('SOAP note not found');
    if (existing.status === 'SIGNED_LOCKED' || existing.status === 'ADDENDUM') {
      throw new BadRequestException('Note is already signed and locked');
    }
    if (!noteRecordHasContent(existing)) {
      throw new BadRequestException('Add at least one SOAP field before signing the note');
    }

    const now = new Date();
    const updated = await this.prisma.$transaction(async (tx: any) => {
      const signed = await tx.therapyNote.update({
        where: { id: noteId },
        data: {
          status: 'SIGNED_LOCKED',
          signedById: staff.id,
          signedAt: now,
          lockedAt: now,
          aiReviewed: true,
        },
      });

      await tx.therapyNoteEditLog.create({
        data: {
          noteId,
          editedById: staff.id,
          field: 'status',
          oldValue: existing.status,
          newValue: 'SIGNED_LOCKED',
        },
      });

      return signed;
    });

    await this.auditService.log({
      clinicId,
      actorId: userId,
      actorType: 'user',
      action: 'SOAP_NOTE_SIGNED_LOCKED',
      entityType: 'TherapyNote',
      entityId: updated.id,
      result: 'SUCCESS',
      metadata: { sessionId: existing.sessionId, signedById: staff.id },
    });

    return this.getNoteWithDetails(updated.id, clinicId);
  }

  async addAddendum(
    noteId: string,
    clinicId: string,
    data: { reason: string; content: string },
    userId?: string,
  ) {
    if (!userId) throw new BadRequestException('Authenticated user required');
    if (!data.reason?.trim() || !data.content?.trim()) {
      throw new BadRequestException('Addendum reason and content are required');
    }
    const staff = await this.requireStaffForUser(userId, clinicId);

    const existing = await this.prisma.therapyNote.findFirst({
      where: { id: noteId, session: { clinicId } },
    });
    if (!existing) throw new NotFoundException('SOAP note not found');
    if (existing.status !== 'SIGNED_LOCKED' && existing.status !== 'ADDENDUM') {
      throw new BadRequestException('Addendums can only be added after a note is signed and locked');
    }

    await this.prisma.$transaction(async (tx: any) => {
      await tx.therapyNoteAddendum.create({
        data: {
          noteId,
          reason: data.reason.trim(),
          content: data.content.trim(),
          createdById: staff.id,
        },
      });
      await tx.therapyNote.update({
        where: { id: noteId },
        data: { status: 'ADDENDUM' },
      });
    });

    await this.auditService.log({
      clinicId,
      actorId: userId,
      actorType: 'user',
      action: 'SOAP_NOTE_ADDENDUM_ADDED',
      entityType: 'TherapyNote',
      entityId: noteId,
      result: 'SUCCESS',
      metadata: { reason: data.reason.trim() },
    });

    return this.getNoteWithDetails(noteId, clinicId);
  }

  async getNoteWithDetails(noteId: string, clinicId: string) {
    const note = await this.prisma.therapyNote.findFirst({
      where: { id: noteId, session: { clinicId } },
      include: {
        authoredBy: { select: { id: true, name: true, staffType: true, qualification: true } },
        signedBy: { select: { id: true, name: true, staffType: true, qualification: true } },
        template: { select: { id: true, name: true, discipline: true, version: true } },
        goalData: {
          include: {
            goal: {
              select: {
                id: true,
                goalText: true,
                metricType: true,
                domain: true,
                baselineValue: true,
                baselineText: true,
                targetValue: true,
                targetConsecutiveSessions: true,
                targetCriterion: true,
              },
            },
          },
        },
        editLogs: {
          orderBy: { editedAt: 'desc' },
          include: { editedBy: { select: { id: true, name: true } } },
        },
        addendums: {
          orderBy: { createdAt: 'asc' },
          include: { createdBy: { select: { id: true, name: true } } },
        },
      },
    });
    if (!note) throw new NotFoundException('SOAP note not found');

    const header = await this.getSessionHeader(note.sessionId, clinicId);

    // Attach calculated comparisons & trends for each goalData row
    const enrichedGoalData = await Promise.all(
      (note.goalData || []).map(async (gd: any) => {
        const priorRows = await this.prisma.sessionGoalData.findMany({
          where: {
            clinicId,
            goalId: gd.goalId,
            sessionId: { not: note.sessionId },
            createdAt: { lt: gd.createdAt },
          },
          orderBy: { createdAt: 'asc' },
          take: 10,
        });
        const previousValues = priorRows
          .map(extractMetricValue)
          .filter((v: number | null): v is number => v !== null);
        const currentValue = extractMetricValue(gd);
        const comparison = computeGoalComparisonAndTrend({
          currentValue,
          baselineValue: gd.goal?.baselineValue ? Number(gd.goal.baselineValue) : null,
          previousValues,
          targetValue: gd.goal?.targetValue ? Number(gd.goal.targetValue) : null,
          targetConsecutiveSessions: gd.goal?.targetConsecutiveSessions ?? 3,
        });
        return { ...gd, calculated: comparison };
      }),
    );

    return {
      ...note,
      header,
      goalData: enrichedGoalData,
    };
  }

  async generateAiSoapDraftFromText(
    sessionId: string,
    clinicId: string,
    input: { text: string; templateId?: string | null; noteId?: string },
    userId?: string,
  ) {
    if (!userId) throw new BadRequestException('Authenticated user required');
    const workspace = await this.getSessionSoapWorkspace(sessionId, clinicId);
    const template = input.templateId
      ? await this.soapTemplateService.getTemplate(input.templateId, clinicId)
      : workspace.template;

    const activeGoals = (workspace.goals || []).flatMap((ltg: any) =>
      (ltg.shortTermGoals || [])
        .filter((stg: any) => stg.status === 'ACTIVE')
        .map((stg: any) => ({
          id: stg.id,
          domain: stg.domain,
          goalText: stg.goalText,
          metricType: stg.metricType,
        })),
    );

    const activeGoalIds = new Set(activeGoals.map((g: any) => g.id));
    const aiRes = await this.aiService.extractStructuredSoap({
      transcript: input.text,
      discipline: template?.discipline || 'SPEECH_LANGUAGE',
      templateSchema: template?.schemaConfig || {},
      activeGoals,
      clinicId,
      createdBy: userId,
      inputRef: sessionId,
    });

    const ex = aiRes.extracted || {};
    const validGoalData: SessionGoalDataInput[] = Array.isArray(ex.goalData)
      ? (ex.goalData.filter(
          (g: any) => typeof g?.goalId === 'string' && activeGoalIds.has(g.goalId),
        ) as SessionGoalDataInput[])
      : [];

    return this.saveStructuredNote(
      sessionId,
      clinicId,
      {
        noteId: input.noteId,
        templateId: template?.id ?? null,
        status: 'DRAFT',
        discipline: template?.discipline ?? null,
        reportedBy: ex.reportedBy ?? null,
        homePracticeStatus: ex.homePracticeStatus ?? null,
        subjectiveData: ex.subjectiveData ?? null,
        objectiveData: ex.objectiveData ?? null,
        assessmentData: ex.assessmentData ?? null,
        planData: ex.planData ?? null,
        goalChangeAction: ex.goalChangeAction ?? null,
        safetyFlags: ex.safetyFlags ?? null,
        goalData: validGoalData,
        isAiDraft: true,
        aiReviewed: false,
        rawTranscript: input.text,
        transcriptSegments: ex.transcriptSegments ?? null,
        flaggedMissingFields: ex.flaggedMissingFields ?? null,
        confidenceFlags: ex.confidenceFlags ?? null,
      },
      userId,
    );
  }

  async generateAiSoapDraftFromAudio(
    sessionId: string,
    clinicId: string,
    input: {
      buffer: Buffer;
      mimeType: string;
      fileName?: string;
      languageCode?: string;
      templateId?: string | null;
      noteId?: string;
    },
    userId?: string,
  ) {
    if (!userId) throw new BadRequestException('Authenticated user required');
    const transcript = await this.aiService.transcribeAudio({
      buffer: input.buffer,
      mimeType: input.mimeType,
      fileName: input.fileName,
      languageCode: input.languageCode,
      createdBy: userId,
      inputRef: sessionId,
      clinicId,
    });

    return this.generateAiSoapDraftFromText(
      sessionId,
      clinicId,
      { text: transcript.text, templateId: input.templateId, noteId: input.noteId },
      userId,
    );
  }
}

