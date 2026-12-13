import {
  Injectable,
  Inject,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { resolveRange } from './dashboard.service';

function ymd(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

@Injectable()
export class DoctorDashboardService {
  constructor(@Inject('PRISMA_CLIENT') private prisma: any) {}

  private isAdminUser(roles?: string[]) {
    return Array.isArray(roles) && roles.includes('ADMIN');
  }

  async listSelectableDoctors(clinicId: string, userId: string, roles?: string[]) {
    if (this.isAdminUser(roles)) {
      return this.prisma.staffProfile.findMany({
        where: { clinicId, isProvider: true, isActive: true },
        orderBy: { name: 'asc' },
        select: {
          id: true,
          name: true,
          staffType: true,
          qualification: true,
          specialization: true,
          registrationNumber: true,
        },
      });
    }

    const own = await this.prisma.staffProfile.findFirst({
      where: { clinicId, userId },
      select: {
        id: true,
        name: true,
        staffType: true,
        qualification: true,
        specialization: true,
        registrationNumber: true,
      },
    });
    return own ? [own] : [];
  }

  async getDoctorPerformance(params: {
    clinicId: string;
    userId: string;
    roles?: string[];
    doctorId?: string;
    period?: string;
    startDate?: string;
    endDate?: string;
  }) {
    const { clinicId, userId, roles, period, startDate, endDate } = params;
    const isAdmin = this.isAdminUser(roles);
    const range = resolveRange(period, startDate, endDate);
    const { from, to } = range;

    let targetDoctorId: string | null = null;
    let doctorProfile: any = null;

    if (!isAdmin) {
      doctorProfile = await this.prisma.staffProfile.findFirst({
        where: { clinicId, userId },
        select: {
          id: true,
          name: true,
          staffType: true,
          qualification: true,
          specialization: true,
          registrationNumber: true,
        },
      });
      if (!doctorProfile) {
        throw new BadRequestException('No doctor/staff profile linked to your account');
      }
      targetDoctorId = doctorProfile.id;
    } else if (params.doctorId && params.doctorId !== 'all') {
      doctorProfile = await this.prisma.staffProfile.findFirst({
        where: { id: params.doctorId, clinicId },
        select: {
          id: true,
          name: true,
          staffType: true,
          qualification: true,
          specialization: true,
          registrationNumber: true,
        },
      });
      if (!doctorProfile) {
        throw new NotFoundException('Doctor profile not found');
      }
      targetDoctorId = doctorProfile.id;
    }

    const sessionDoctorWhere = targetDoctorId
      ? { OR: [{ doctorId: targetDoctorId }, { doctorId: null, therapistId: targetDoctorId }] }
      : {};

    const [opCases, therapySessions, appointments, activeCasesCount, allProviders] = await Promise.all([
      this.prisma.opCase.findMany({
        where: {
          clinicId,
          createdAt: { gte: from, lte: to },
          ...(targetDoctorId ? { providerId: targetDoctorId } : {}),
        },
        select: {
          id: true,
          patientId: true,
          providerId: true,
          createdAt: true,
          patient: { select: { createdAt: true } },
        },
      }),
      this.prisma.therapySession.findMany({
        where: {
          clinicId,
          scheduledAt: { gte: from, lte: to },
          ...sessionDoctorWhere,
        },
        include: {
          therapyCase: {
            select: {
              id: true,
              title: true,
              patientId: true,
              patient: { select: { id: true, name: true, patientNumber: true, createdAt: true } },
            },
          },
          doctor: { select: { id: true, name: true } },
          therapist: { select: { id: true, name: true } },
          notes: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: { id: true, status: true, signedAt: true },
          },
          goalData: {
            select: { goalStatus: true },
          },
        },
        orderBy: { scheduledAt: 'asc' },
      }),
      this.prisma.appointment.count({
        where: {
          clinicId,
          appointmentAt: { gte: from, lte: to },
          ...(targetDoctorId ? { providerId: targetDoctorId } : {}),
        },
      }),
      this.prisma.therapyCase.count({
        where: {
          clinicId,
          status: 'ACTIVE',
          ...(targetDoctorId
            ? {
                OR: [
                  { therapistId: targetDoctorId },
                  { sessions: { some: { doctorId: targetDoctorId } } },
                ],
              }
            : {}),
        },
      }),
      targetDoctorId === null
        ? this.prisma.staffProfile.findMany({
            where: { clinicId, isProvider: true, isActive: true },
            orderBy: { name: 'asc' },
            select: {
              id: true,
              name: true,
              staffType: true,
              qualification: true,
              specialization: true,
            },
          })
        : Promise.resolve([]),
    ]);

    // Patient counts (unique, new vs repeat in range)
    const seenPatients = new Map<string, Date>();
    for (const op of opCases) {
      if (op.patientId && !seenPatients.has(op.patientId)) {
        seenPatients.set(op.patientId, new Date(op.patient?.createdAt || op.createdAt));
      }
    }
    for (const s of therapySessions) {
      const pid = s.therapyCase?.patientId;
      if (pid && !seenPatients.has(pid)) {
        seenPatients.set(pid, new Date(s.therapyCase?.patient?.createdAt || s.scheduledAt));
      }
    }

    let newPatientsCount = 0;
    let repeatPatientsCount = 0;
    for (const createdAt of seenPatients.values()) {
      if (createdAt >= from && createdAt <= to) newPatientsCount++;
      else repeatPatientsCount++;
    }

    // Therapy session metrics
    let completed = 0;
    let scheduled = 0;
    let cancelled = 0;
    let noShow = 0;
    let pendingSoapNotesCount = 0;
    let signedSoapNotesCount = 0;
    let durationSum = 0;
    let durationCount = 0;

    const goalOutcomes = { achieved: 0, progressing: 0, plateau: 0, regressed: 0 };
    const pendingSoapSessions: any[] = [];

    for (const s of therapySessions) {
      if (s.status === 'COMPLETED') completed++;
      else if (s.status === 'SCHEDULED' || s.status === 'RESCHEDULED') scheduled++;
      else if (s.status === 'CANCELLED') cancelled++;
      else if (s.status === 'NO_SHOW') noShow++;

      const latestNote = s.notes?.[0];
      if (latestNote && (latestNote.status === 'SIGNED_LOCKED' || latestNote.status === 'ADDENDUM')) {
        signedSoapNotesCount++;
      } else if (s.status === 'COMPLETED') {
        pendingSoapNotesCount++;
        pendingSoapSessions.push({
          sessionId: s.id,
          scheduledAt: s.scheduledAt,
          patientName: s.therapyCase?.patient?.name,
          patientNumber: s.therapyCase?.patient?.patientNumber,
          caseTitle: s.therapyCase?.title,
          doctorName: s.doctor?.name ?? s.therapist?.name,
          noteStatus: latestNote?.status ?? 'MISSING',
        });
      }

      if (s.actualDurationMinutes != null) {
        durationSum += s.actualDurationMinutes;
        durationCount++;
      } else if (s.durationMinutes != null && s.status === 'COMPLETED') {
        durationSum += s.durationMinutes;
        durationCount++;
      }

      for (const gd of s.goalData || []) {
        if (gd.goalStatus === 'ACHIEVED') goalOutcomes.achieved++;
        else if (gd.goalStatus === 'PROGRESSING') goalOutcomes.progressing++;
        else if (gd.goalStatus === 'PLATEAU') goalOutcomes.plateau++;
        else if (gd.goalStatus === 'REGRESSED') goalOutcomes.regressed++;
      }
    }

    const totalSessions = therapySessions.length;
    const completionRatePercent =
      totalSessions > 0 ? Math.round((completed / totalSessions) * 10000) / 100 : 0;
    const avgActualDurationMinutes =
      durationCount > 0 ? Math.round(durationSum / durationCount) : null;

    // Daily trend buckets
    const buckets = new Map<string, { date: string; opConsultations: number; therapyCompleted: number; therapyTotal: number }>();
    const ensureBucket = (d: Date) => {
      const key = ymd(d);
      if (!buckets.has(key)) {
        buckets.set(key, { date: key, opConsultations: 0, therapyCompleted: 0, therapyTotal: 0 });
      }
      return buckets.get(key)!;
    };

    for (const op of opCases) {
      ensureBucket(new Date(op.createdAt)).opConsultations++;
    }
    for (const s of therapySessions) {
      const b = ensureBucket(new Date(s.scheduledAt));
      b.therapyTotal++;
      if (s.status === 'COMPLETED') b.therapyCompleted++;
    }

    const dailyTrend = [...buckets.values()].sort((a, b) => a.date.localeCompare(b.date));

    // Today's queue (always for today regardless of selected range)
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    const todayQueue = await this.prisma.therapySession.findMany({
      where: {
        clinicId,
        scheduledAt: { gte: todayStart, lte: todayEnd },
        ...sessionDoctorWhere,
      },
      orderBy: { scheduledAt: 'asc' },
      take: 25,
      include: {
        therapyCase: {
          select: {
            id: true,
            title: true,
            patient: { select: { id: true, name: true, patientNumber: true } },
          },
        },
        doctor: { select: { id: true, name: true } },
        notes: { orderBy: { createdAt: 'desc' }, take: 1, select: { id: true, status: true } },
      },
    });

    // Admin All-Doctors comparison table
    let doctorComparison: any[] = [];
    if (targetDoctorId === null && allProviders.length > 0) {
      doctorComparison = allProviders.map((doc: any) => {
        const docOps = opCases.filter((o: any) => o.providerId === doc.id);
        const docSessions = therapySessions.filter(
          (s: any) => s.doctorId === doc.id || (!s.doctorId && s.therapistId === doc.id),
        );
        const docPatients = new Set<string>([
          ...docOps.map((o: any) => o.patientId),
          ...docSessions.map((s: any) => s.therapyCase?.patientId).filter(Boolean),
        ]);
        const docCompleted = docSessions.filter((s: any) => s.status === 'COMPLETED').length;
        const docSigned = docSessions.filter((s: any) => {
          const st = s.notes?.[0]?.status;
          return st === 'SIGNED_LOCKED' || st === 'ADDENDUM';
        }).length;
        const docPendingSoap = docSessions.filter((s: any) => {
          const st = s.notes?.[0]?.status;
          return s.status === 'COMPLETED' && st !== 'SIGNED_LOCKED' && st !== 'ADDENDUM';
        }).length;

        return {
          doctorId: doc.id,
          name: doc.name,
          staffType: doc.staffType,
          qualification: doc.qualification,
          specialization: doc.specialization,
          uniquePatients: docPatients.size,
          opConsultations: docOps.length,
          sessionsTotal: docSessions.length,
          sessionsCompleted: docCompleted,
          completionRatePercent:
            docSessions.length > 0
              ? Math.round((docCompleted / docSessions.length) * 10000) / 100
              : 0,
          signedSoapCount: docSigned,
          pendingSoapCount: docPendingSoap,
        };
      });
    }

    return {
      scope: targetDoctorId ? ('SINGLE_DOCTOR' as const) : ('ALL_DOCTORS' as const),
      doctor: doctorProfile,
      range: { period: range.period, from, to },
      kpis: {
        uniquePatientsSeen: seenPatients.size,
        newPatientsCount,
        repeatPatientsCount,
        activeTherapyCasesCount: activeCasesCount,
        opConsultationsCount: opCases.length,
        appointmentsCount: appointments,
        therapySessions: {
          total: totalSessions,
          completed,
          scheduled,
          cancelled,
          noShow,
          completionRatePercent,
        },
        pendingSoapNotesCount,
        signedSoapNotesCount,
        avgActualDurationMinutes,
      },
      goalOutcomes,
      charts: {
        dailyTrend,
        sessionStatusMix: [
          { name: 'Completed', value: completed },
          { name: 'Scheduled', value: scheduled },
          { name: 'Cancelled', value: cancelled },
          { name: 'No-show', value: noShow },
        ],
      },
      todayQueue: todayQueue.map((s: any) => ({
        sessionId: s.id,
        scheduledAt: s.scheduledAt,
        status: s.status,
        patientName: s.therapyCase?.patient?.name,
        patientNumber: s.therapyCase?.patient?.patientNumber,
        caseTitle: s.therapyCase?.title,
        doctorName: s.doctor?.name,
        noteStatus: s.notes?.[0]?.status ?? null,
      })),
      pendingSoapSessions,
      doctorComparison,
    };
  }
}

