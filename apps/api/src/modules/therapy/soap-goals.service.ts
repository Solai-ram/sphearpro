import {
  Injectable,
  Inject,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { GoalMetricType, GoalStatus, SoapDiscipline } from '@prisma/client';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class SoapGoalsService {
  constructor(
    @Inject('PRISMA_CLIENT') private prisma: any,
    private auditService: AuditService,
  ) {}

  private async requireCase(caseId: string, clinicId: string) {
    const therapyCase = await this.prisma.therapyCase.findFirst({
      where: { id: caseId, clinicId },
      select: { id: true, clinicId: true, patientId: true, title: true },
    });
    if (!therapyCase) throw new NotFoundException('Therapy case not found');
    return therapyCase;
  }

  async listCaseGoals(caseId: string, clinicId: string) {
    await this.requireCase(caseId, clinicId);
    return this.prisma.therapyLongTermGoal.findMany({
      where: { therapyCaseId: caseId, clinicId },
      orderBy: { createdAt: 'asc' },
      include: {
        shortTermGoals: {
          orderBy: { createdAt: 'asc' },
          include: {
            sessionGoalData: {
              orderBy: { createdAt: 'desc' },
              take: 3,
              select: {
                id: true,
                sessionId: true,
                accuracyPercent: true,
                goalStatus: true,
                promptLevel: true,
                durationSeconds: true,
                measuredValue: true,
                measuredUnit: true,
                countValue: true,
                rateValue: true,
                createdAt: true,
              },
            },
          },
        },
      },
    });
  }

  async createLongTermGoal(
    caseId: string,
    clinicId: string,
    data: {
      discipline?: SoapDiscipline;
      domain: string;
      goalText: string;
      status?: GoalStatus;
      startDate?: string;
      targetDate?: string;
    },
    createdBy?: string,
  ) {
    const therapyCase = await this.requireCase(caseId, clinicId);
    if (!data.domain?.trim() || !data.goalText?.trim()) {
      throw new BadRequestException('domain and goalText are required');
    }

    const ltg = await this.prisma.therapyLongTermGoal.create({
      data: {
        clinicId,
        therapyCaseId: therapyCase.id,
        patientId: therapyCase.patientId,
        discipline: data.discipline ?? 'SPEECH_LANGUAGE',
        domain: data.domain.trim(),
        goalText: data.goalText.trim(),
        status: data.status ?? 'ACTIVE',
        startDate: data.startDate ? new Date(data.startDate) : null,
        targetDate: data.targetDate ? new Date(data.targetDate) : null,
      },
      include: { shortTermGoals: true },
    });

    await this.auditService.log({
      clinicId,
      actorId: createdBy,
      actorType: 'user',
      action: 'THERAPY_LTG_CREATED',
      entityType: 'TherapyLongTermGoal',
      entityId: ltg.id,
      result: 'SUCCESS',
      metadata: { therapyCaseId: caseId, domain: ltg.domain },
    });

    return ltg;
  }

  async updateLongTermGoal(
    id: string,
    clinicId: string,
    data: {
      discipline?: SoapDiscipline;
      domain?: string;
      goalText?: string;
      status?: GoalStatus;
      startDate?: string | null;
      targetDate?: string | null;
    },
    updatedBy?: string,
  ) {
    const existing = await this.prisma.therapyLongTermGoal.findFirst({
      where: { id, clinicId },
    });
    if (!existing) throw new NotFoundException('Long-term goal not found');

    const updated = await this.prisma.therapyLongTermGoal.update({
      where: { id },
      data: {
        ...(data.discipline !== undefined ? { discipline: data.discipline } : {}),
        ...(data.domain !== undefined ? { domain: data.domain.trim() } : {}),
        ...(data.goalText !== undefined ? { goalText: data.goalText.trim() } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.startDate !== undefined
          ? { startDate: data.startDate ? new Date(data.startDate) : null }
          : {}),
        ...(data.targetDate !== undefined
          ? { targetDate: data.targetDate ? new Date(data.targetDate) : null }
          : {}),
      },
      include: { shortTermGoals: true },
    });

    await this.auditService.log({
      clinicId,
      actorId: updatedBy,
      actorType: 'user',
      action: 'THERAPY_LTG_UPDATED',
      entityType: 'TherapyLongTermGoal',
      entityId: id,
      result: 'SUCCESS',
      metadata: { status: updated.status },
    });

    return updated;
  }

  async deleteLongTermGoal(id: string, clinicId: string, deletedBy?: string) {
    const existing = await this.prisma.therapyLongTermGoal.findFirst({
      where: { id, clinicId },
    });
    if (!existing) throw new NotFoundException('Long-term goal not found');

    await this.prisma.therapyLongTermGoal.delete({ where: { id } });

    await this.auditService.log({
      clinicId,
      actorId: deletedBy,
      actorType: 'user',
      action: 'THERAPY_LTG_DELETED',
      entityType: 'TherapyLongTermGoal',
      entityId: id,
      result: 'SUCCESS',
    });

    return { deleted: true, id };
  }

  async createShortTermGoal(
    ltgId: string,
    clinicId: string,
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
      startDate?: string;
      targetDate?: string;
    },
    createdBy?: string,
  ) {
    const ltg = await this.prisma.therapyLongTermGoal.findFirst({
      where: { id: ltgId, clinicId },
    });
    if (!ltg) throw new NotFoundException('Parent long-term goal not found');
    if (!data.goalText?.trim()) {
      throw new BadRequestException('goalText is required');
    }

    const stg = await this.prisma.therapyShortTermGoal.create({
      data: {
        clinicId,
        parentLtgId: ltg.id,
        therapyCaseId: ltg.therapyCaseId,
        patientId: ltg.patientId,
        discipline: data.discipline ?? ltg.discipline,
        domain: data.domain?.trim() || ltg.domain,
        goalText: data.goalText.trim(),
        metricType: data.metricType ?? 'TRIALS_CORRECT',
        baselineValue: data.baselineValue ?? null,
        baselineText: data.baselineText ?? null,
        targetValue: data.targetValue ?? null,
        targetConsecutiveSessions: data.targetConsecutiveSessions ?? 3,
        targetCriterion: data.targetCriterion ?? null,
        status: data.status ?? 'ACTIVE',
        startDate: data.startDate ? new Date(data.startDate) : null,
        targetDate: data.targetDate ? new Date(data.targetDate) : null,
      },
    });

    await this.auditService.log({
      clinicId,
      actorId: createdBy,
      actorType: 'user',
      action: 'THERAPY_STG_CREATED',
      entityType: 'TherapyShortTermGoal',
      entityId: stg.id,
      result: 'SUCCESS',
      metadata: { parentLtgId: ltgId, metricType: stg.metricType },
    });

    return stg;
  }

  async updateShortTermGoal(
    id: string,
    clinicId: string,
    data: {
      discipline?: SoapDiscipline;
      domain?: string;
      goalText?: string;
      metricType?: GoalMetricType;
      baselineValue?: number | null;
      baselineText?: string | null;
      targetValue?: number | null;
      targetConsecutiveSessions?: number | null;
      targetCriterion?: string | null;
      status?: GoalStatus;
      startDate?: string | null;
      targetDate?: string | null;
    },
    updatedBy?: string,
  ) {
    const existing = await this.prisma.therapyShortTermGoal.findFirst({
      where: { id, clinicId },
    });
    if (!existing) throw new NotFoundException('Short-term goal not found');

    const updated = await this.prisma.therapyShortTermGoal.update({
      where: { id },
      data: {
        ...(data.discipline !== undefined ? { discipline: data.discipline } : {}),
        ...(data.domain !== undefined ? { domain: data.domain.trim() } : {}),
        ...(data.goalText !== undefined ? { goalText: data.goalText.trim() } : {}),
        ...(data.metricType !== undefined ? { metricType: data.metricType } : {}),
        ...(data.baselineValue !== undefined ? { baselineValue: data.baselineValue } : {}),
        ...(data.baselineText !== undefined ? { baselineText: data.baselineText } : {}),
        ...(data.targetValue !== undefined ? { targetValue: data.targetValue } : {}),
        ...(data.targetConsecutiveSessions !== undefined
          ? { targetConsecutiveSessions: data.targetConsecutiveSessions }
          : {}),
        ...(data.targetCriterion !== undefined ? { targetCriterion: data.targetCriterion } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.startDate !== undefined
          ? { startDate: data.startDate ? new Date(data.startDate) : null }
          : {}),
        ...(data.targetDate !== undefined
          ? { targetDate: data.targetDate ? new Date(data.targetDate) : null }
          : {}),
      },
    });

    await this.auditService.log({
      clinicId,
      actorId: updatedBy,
      actorType: 'user',
      action: 'THERAPY_STG_UPDATED',
      entityType: 'TherapyShortTermGoal',
      entityId: id,
      result: 'SUCCESS',
      metadata: { status: updated.status },
    });

    return updated;
  }

  async deleteShortTermGoal(id: string, clinicId: string, deletedBy?: string) {
    const existing = await this.prisma.therapyShortTermGoal.findFirst({
      where: { id, clinicId },
    });
    if (!existing) throw new NotFoundException('Short-term goal not found');

    await this.prisma.therapyShortTermGoal.delete({ where: { id } });

    await this.auditService.log({
      clinicId,
      actorId: deletedBy,
      actorType: 'user',
      action: 'THERAPY_STG_DELETED',
      entityType: 'TherapyShortTermGoal',
      entityId: id,
      result: 'SUCCESS',
    });

    return { deleted: true, id };
  }
}

