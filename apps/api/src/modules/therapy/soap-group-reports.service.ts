import {
  Injectable,
  Inject,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import {
  calculateAttendanceSummary,
  calculateTaskAnalysisSummary,
  computeGoalComparisonAndTrend,
} from './soap-calculations';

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
export class SoapGroupReportsService {
  constructor(
    @Inject('PRISMA_CLIENT') private prisma: any,
    private auditService: AuditService,
  ) {}

  // ---------------------------------------------------------------------------
  // Group Sessions (shared activity description + isolated per-child notes)
  // ---------------------------------------------------------------------------

  async listGroupSessions(clinicId: string) {
    return this.prisma.therapySessionGroup.findMany({
      where: { clinicId },
      orderBy: { scheduledAt: 'desc' },
      include: {
        therapyType: { select: { id: true, name: true } },
        doctor: { select: { id: true, name: true } },
        sessions: {
          include: {
            therapyCase: {
              select: {
                id: true,
                title: true,
                patient: { select: { id: true, name: true, patientNumber: true } },
              },
            },
            notes: {
              select: { id: true, status: true, signedAt: true },
              orderBy: { createdAt: 'desc' },
              take: 1,
            },
          },
        },
      },
    });
  }

  async createGroupSession(
    clinicId: string,
    data: {
      title: string;
      therapyTypeId?: string | null;
      doctorId?: string | null;
      scheduledAt: string;
      durationMinutes?: number;
      participantCaseIds: string[];
      sharedActivities?: string;
    },
    createdBy?: string,
  ) {
    if (!data.title?.trim()) throw new BadRequestException('Group title is required');
    if (!Array.isArray(data.participantCaseIds) || data.participantCaseIds.length === 0) {
      throw new BadRequestException('At least one participant therapyCaseId is required');
    }

    const cases = await this.prisma.therapyCase.findMany({
      where: { clinicId, id: { in: data.participantCaseIds } },
      select: { id: true, therapistId: true },
    });
    if (cases.length !== data.participantCaseIds.length) {
      throw new BadRequestException('One or more therapy cases were not found in this clinic');
    }

    const scheduledAt = new Date(data.scheduledAt);
    if (Number.isNaN(scheduledAt.getTime())) {
      throw new BadRequestException('Invalid scheduledAt date');
    }

    const group = await this.prisma.$transaction(async (tx: any) => {
      const created = await tx.therapySessionGroup.create({
        data: {
          clinicId,
          title: data.title.trim(),
          therapyTypeId: data.therapyTypeId ?? null,
          doctorId: data.doctorId ?? null,
          scheduledAt,
          durationMinutes: data.durationMinutes ?? 45,
          sharedActivities: data.sharedActivities ?? null,
          status: 'SCHEDULED',
        },
      });

      for (const c of cases) {
        await tx.therapySession.create({
          data: {
            clinicId,
            therapyCaseId: c.id,
            therapistId: c.therapistId,
            doctorId: data.doctorId ?? c.therapistId,
            groupSessionId: created.id,
            sessionMode: 'GROUP',
            durationMinutes: data.durationMinutes ?? 45,
            scheduledAt,
            status: 'SCHEDULED',
          },
        });
      }

      return created;
    });

    await this.auditService.log({
      clinicId,
      actorId: createdBy,
      actorType: 'user',
      action: 'THERAPY_GROUP_SESSION_CREATED',
      entityType: 'TherapySessionGroup',
      entityId: group.id,
      result: 'SUCCESS',
      metadata: { participants: cases.length },
    });

    return this.getGroupSession(group.id, clinicId);
  }

  async getGroupSession(groupId: string, clinicId: string) {
    const group = await this.prisma.therapySessionGroup.findFirst({
      where: { id: groupId, clinicId },
      include: {
        therapyType: { select: { id: true, name: true } },
        doctor: { select: { id: true, name: true, qualification: true } },
        sessions: {
          orderBy: { createdAt: 'asc' },
          include: {
            attendance: true,
            therapyCase: {
              select: {
                id: true,
                title: true,
                patient: { select: { id: true, name: true, patientNumber: true, dateOfBirth: true, gender: true } },
              },
            },
            notes: {
              orderBy: { createdAt: 'desc' },
              take: 1,
              select: {
                id: true,
                status: true,
                signedAt: true,
                isAiDraft: true,
              },
            },
          },
        },
      },
    });
    if (!group) throw new NotFoundException('Group session not found');
    return group;
  }

  async updateGroupSharedContent(
    groupId: string,
    clinicId: string,
    data: {
      sharedActivities?: string;
      sharedPeerInteraction?: string;
      applyToDraftNotes?: boolean;
    },
    updatedBy?: string,
  ) {
    const group = await this.getGroupSession(groupId, clinicId);
    const updated = await this.prisma.therapySessionGroup.update({
      where: { id: groupId },
      data: {
        ...(data.sharedActivities !== undefined ? { sharedActivities: data.sharedActivities } : {}),
        ...(data.sharedPeerInteraction !== undefined
          ? { sharedPeerInteraction: data.sharedPeerInteraction }
          : {}),
      },
    });

    if (data.applyToDraftNotes) {
      for (const s of group.sessions) {
        const draft = await this.prisma.therapyNote.findFirst({
          where: { sessionId: s.id, status: { in: ['DRAFT', 'IN_REVIEW'] } },
          orderBy: { createdAt: 'desc' },
        });
        if (draft) {
          const prevObj = (draft.objectiveData as Record<string, any>) || {};
          await this.prisma.therapyNote.update({
            where: { id: draft.id },
            data: {
              activities: updated.sharedActivities ?? draft.activities,
              objectiveData: {
                ...prevObj,
                ...(updated.sharedActivities ? { activities: updated.sharedActivities } : {}),
                ...(updated.sharedPeerInteraction
                  ? { peerInteraction: updated.sharedPeerInteraction }
                  : {}),
              },
            },
          });
        }
      }
    }

    await this.auditService.log({
      clinicId,
      actorId: updatedBy,
      actorType: 'user',
      action: 'THERAPY_GROUP_SHARED_UPDATED',
      entityType: 'TherapySessionGroup',
      entityId: groupId,
      result: 'SUCCESS',
      metadata: { applyToDraftNotes: Boolean(data.applyToDraftNotes) },
    });

    return this.getGroupSession(groupId, clinicId);
  }

  // ---------------------------------------------------------------------------
  // Periodic Progress / Discharge Summary (Report 20) + Exports
  // ---------------------------------------------------------------------------

  async getPeriodicSummary(
    caseId: string,
    clinicId: string,
    opts?: { fromDate?: string; toDate?: string; reportType?: 'PROGRESS_REVIEW' | 'DISCHARGE_SUMMARY' },
  ) {
    const therapyCase = await this.prisma.therapyCase.findFirst({
      where: { id: caseId, clinicId },
      include: {
        patient: { select: { id: true, name: true, patientNumber: true, dateOfBirth: true, gender: true } },
        therapist: { select: { id: true, name: true, qualification: true } },
      },
    });
    if (!therapyCase) throw new NotFoundException('Therapy case not found');

    const dateFilter: Record<string, any> = {};
    if (opts?.fromDate) dateFilter.gte = new Date(opts.fromDate);
    if (opts?.toDate) dateFilter.lte = new Date(opts.toDate);

    const sessions = await this.prisma.therapySession.findMany({
      where: {
        clinicId,
        therapyCaseId: caseId,
        ...(Object.keys(dateFilter).length > 0 ? { scheduledAt: dateFilter } : {}),
      },
      include: { attendance: true },
      orderBy: { scheduledAt: 'asc' },
    });

    const attendance = calculateAttendanceSummary(sessions);

    const goals = await this.prisma.therapyShortTermGoal.findMany({
      where: { clinicId, therapyCaseId: caseId },
      orderBy: { createdAt: 'asc' },
      include: {
        parentLtg: { select: { id: true, goalText: true, domain: true } },
        sessionGoalData: {
          orderBy: { createdAt: 'asc' },
          include: {
            session: { select: { id: true, scheduledAt: true } },
          },
        },
      },
    });

    const goalProgressTable = goals.map((g: any) => {
      const points = (g.sessionGoalData || [])
        .map((row: any) => ({
          sessionId: row.sessionId,
          date: row.session?.scheduledAt ?? row.createdAt,
          value: extractMetricValue(row),
          goalStatus: row.goalStatus,
        }))
        .filter((p: any) => p.value !== null);

      const values = points.map((p: any) => p.value as number);
      const currentValue = values.length > 0 ? values[values.length - 1] : null;
      const priorValues = values.length > 1 ? values.slice(0, -1) : [];
      const comparison = computeGoalComparisonAndTrend({
        currentValue,
        baselineValue: g.baselineValue ? Number(g.baselineValue) : null,
        previousValues: priorValues,
        targetValue: g.targetValue ? Number(g.targetValue) : null,
        targetConsecutiveSessions: g.targetConsecutiveSessions ?? 3,
      });

      return {
        goalId: g.id,
        parentLtg: g.parentLtg,
        domain: g.domain,
        goalText: g.goalText,
        metricType: g.metricType,
        baselineValue: g.baselineValue ? Number(g.baselineValue) : null,
        baselineText: g.baselineText,
        targetValue: g.targetValue ? Number(g.targetValue) : null,
        targetCriterion: g.targetCriterion,
        status: g.status,
        currentValue,
        ...comparison,
        series: points,
      };
    });

    const latestSignedNote = await this.prisma.therapyNote.findFirst({
      where: {
        session: { therapyCaseId: caseId, clinicId },
        status: { in: ['SIGNED_LOCKED', 'ADDENDUM'] },
      },
      orderBy: { signedAt: 'desc' },
      select: {
        id: true,
        signedAt: true,
        assessmentData: true,
        planData: true,
        progress: true,
        nextPlan: true,
      },
    });

    return {
      reportType: opts?.reportType || 'PROGRESS_REVIEW',
      generatedAt: new Date().toISOString(),
      case: {
        id: therapyCase.id,
        title: therapyCase.title,
        status: therapyCase.status,
        diagnosis: therapyCase.assessment,
        patient: therapyCase.patient,
        therapist: therapyCase.therapist,
      },
      attendance,
      goalProgressTable,
      latestTherapistNotes: latestSignedNote,
    };
  }

  /**
   * Caregiver-safe view of a SOAP note: strictly excludes internal-only fields
   * (rawTranscript, transcriptSegments, confidenceFlags, aiMismatchFlags, editLogs, safetyFlags).
   */
  async getCaregiverSummary(noteId: string, clinicId: string) {
    const note = await this.prisma.therapyNote.findFirst({
      where: { id: noteId, session: { clinicId } },
      include: {
        session: {
          include: {
            therapyCase: {
              include: {
                patient: { select: { id: true, name: true, patientNumber: true } },
              },
            },
          },
        },
        signedBy: { select: { name: true, qualification: true } },
        authoredBy: { select: { name: true, qualification: true } },
        goalData: {
          include: {
            goal: { select: { domain: true, goalText: true, metricType: true } },
          },
        },
      },
    });
    if (!note) throw new NotFoundException('SOAP note not found');

    const obj = (note.objectiveData as Record<string, any>) || {};
    const assess = (note.assessmentData as Record<string, any>) || {};
    const plan = (note.planData as Record<string, any>) || {};

    return {
      noteId: note.id,
      status: note.status,
      sessionDate: note.session.scheduledAt,
      sessionMode: note.sessionMode ?? note.session.sessionMode,
      client: note.session.therapyCase.patient,
      clinician: note.signedBy ?? note.authoredBy,
      signedAt: note.signedAt,
      activitiesSummary: obj.activities ?? note.activities ?? null,
      progressSummary: assess.overallResponse ?? note.progress ?? null,
      goalsWorkedOn: (note.goalData || []).map((g: any) => ({
        domain: g.goal?.domain,
        goalText: g.goal?.goalText,
        goalStatus: g.goalStatus,
        accuracyPercent: g.accuracyPercent !== null ? Number(g.accuracyPercent) : null,
      })),
      homeProgram: plan.homeProgram ?? note.nextPlan ?? null,
      nextSessionDate: plan.frequencyAndNextDate ?? null,
    };
  }

  async exportCaseSoapJson(caseId: string, clinicId: string) {
    const summary = await this.getPeriodicSummary(caseId, clinicId);
    const notes = await this.prisma.therapyNote.findMany({
      where: { session: { therapyCaseId: caseId, clinicId } },
      orderBy: { createdAt: 'asc' },
      include: {
        session: { select: { id: true, scheduledAt: true, sessionMode: true, status: true } },
        goalData: true,
        addendums: true,
      },
    });

    return {
      exportedAt: new Date().toISOString(),
      ...summary,
      notes,
    };
  }
}

