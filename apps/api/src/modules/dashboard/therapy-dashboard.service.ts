import { Injectable, Inject } from '@nestjs/common';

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
  if (years < 1) return `${Math.max(0, months)}m`;
  return `${years}y`;
}

@Injectable()
export class TherapyDashboardService {
  constructor(@Inject('PRISMA_CLIENT') private prisma: any) {}

  async getTherapyPatientDashboard(params: {
    clinicId: string;
    userId: string;
    roles?: string[];
    search?: string;
    status?: string;
    therapistId?: string;
    attentionFilter?: string;
  }) {
    const { clinicId, userId, roles, search, status, therapistId, attentionFilter } = params;
    const isAdminOrReception =
      Array.isArray(roles) && (roles.includes('ADMIN') || roles.includes('RECEPTIONIST'));

    let scopedStaffId: string | null = null;
    if (!isAdminOrReception) {
      const own = await this.prisma.staffProfile.findFirst({
        where: { clinicId, userId },
        select: { id: true },
      });
      scopedStaffId = own?.id ?? '__none__';
    } else if (therapistId) {
      scopedStaffId = therapistId;
    }

    const where: Record<string, any> = { clinicId };
    if (status) where.status = status;
    else where.status = 'ACTIVE';

    if (scopedStaffId) {
      where.OR = [
        { therapistId: scopedStaffId },
        { sessions: { some: { doctorId: scopedStaffId } } },
      ];
    }

    if (search?.trim()) {
      const q = search.trim();
      where.AND = [
        {
          OR: [
            { title: { contains: q, mode: 'insensitive' } },
            { patient: { name: { contains: q, mode: 'insensitive' } } },
            { patient: { patientNumber: { contains: q, mode: 'insensitive' } } },
            { patient: { phone: { contains: q } } },
          ],
        },
      ];
    }

    const cases = await this.prisma.therapyCase.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      take: 100,
      include: {
        patient: {
          select: { id: true, name: true, patientNumber: true, phone: true, dateOfBirth: true, gender: true },
        },
        therapist: { select: { id: true, name: true, staffType: true } },
        packages: {
          orderBy: { purchasedAt: 'desc' },
          include: {
            package: {
              select: {
                id: true,
                name: true,
                therapyType: { select: { id: true, name: true } },
              },
            },
          },
        },
        sessions: {
          orderBy: { scheduledAt: 'asc' },
          include: {
            attendance: { select: { status: true } },
            notes: {
              orderBy: { createdAt: 'desc' },
              take: 1,
              select: { id: true, status: true, signedAt: true },
            },
          },
        },
        shortTermGoals: {
          select: {
            id: true,
            status: true,
            domain: true,
            goalText: true,
            sessionGoalData: {
              orderBy: { createdAt: 'desc' },
              take: 1,
              select: { goalStatus: true, accuracyPercent: true },
            },
          },
        },
      },
    });

    const now = new Date();
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    weekStart.setHours(0, 0, 0, 0);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);
    weekEnd.setHours(23, 59, 59, 999);
    const sevenDaysOut = new Date(now.getTime() + 7 * 86_400_000);

    let sessionsThisWeekCount = 0;
    let pendingSoapNotesCount = 0;
    let expiringPackagesCount = 0;
    let totalAttended = 0;
    let totalFinished = 0;

    const goalStatusCounts = { achieved: 0, progressing: 0, plateau: 0, regressed: 0 };
    const disciplineCounts = new Map<string, number>();

    const rows = cases.map((c: any) => {
      const latestPkg = c.packages?.[0] ?? null;
      const totalPkgSessions = latestPkg?.totalSessions ?? 0;
      const usedPkgSessions = latestPkg?.usedSessions ?? 0;
      const remainingPkgSessions = Math.max(0, totalPkgSessions - usedPkgSessions);
      const isExpiringSoon = Boolean(
        latestPkg &&
          (remainingPkgSessions <= 2 ||
            (latestPkg.expiryDate && new Date(latestPkg.expiryDate) <= sevenDaysOut)),
      );
      if (isExpiringSoon) expiringPackagesCount++;

      const therapyTypeName = latestPkg?.package?.therapyType?.name || 'General Therapy';
      disciplineCounts.set(therapyTypeName, (disciplineCounts.get(therapyTypeName) || 0) + 1);

      let attended = 0;
      let finished = 0;
      let nextSession: any = null;
      let lastCompletedSession: any = null;
      let casePendingSoapCount = 0;

      for (const s of c.sessions || []) {
        const dt = new Date(s.scheduledAt);
        if (dt >= weekStart && dt <= weekEnd) sessionsThisWeekCount++;

        const att = s.attendance?.status;
        if (att === 'PRESENT' || att === 'LATE' || s.status === 'COMPLETED') {
          attended++;
          finished++;
        } else if (att === 'ABSENT' || att === 'CANCELLED' || s.status === 'NO_SHOW' || s.status === 'CANCELLED') {
          finished++;
        }

        if (s.status === 'SCHEDULED' && dt >= now && !nextSession) {
          nextSession = { id: s.id, scheduledAt: s.scheduledAt };
        }
        if (s.status === 'COMPLETED') {
          lastCompletedSession = s;
          const noteStatus = s.notes?.[0]?.status;
          if (noteStatus !== 'SIGNED_LOCKED' && noteStatus !== 'ADDENDUM') {
            casePendingSoapCount++;
            pendingSoapNotesCount++;
          }
        }
      }

      totalAttended += attended;
      totalFinished += finished;
      const attendancePercent = finished > 0 ? Math.round((attended / finished) * 100) : 100;

      const stgs = c.shortTermGoals || [];
      let stgAchieved = 0;
      for (const stg of stgs) {
        if (stg.status === 'ACHIEVED') stgAchieved++;
        const latestStatus = stg.sessionGoalData?.[0]?.goalStatus;
        if (latestStatus === 'ACHIEVED') goalStatusCounts.achieved++;
        else if (latestStatus === 'PROGRESSING') goalStatusCounts.progressing++;
        else if (latestStatus === 'PLATEAU') goalStatusCounts.plateau++;
        else if (latestStatus === 'REGRESSED') goalStatusCounts.regressed++;
      }

      const lastNote = lastCompletedSession?.notes?.[0] ?? null;

      return {
        caseId: c.id,
        title: c.title,
        status: c.status,
        therapyType: therapyTypeName,
        clinician: c.therapist,
        patient: {
          id: c.patient.id,
          name: c.patient.name,
          patientNumber: c.patient.patientNumber,
          phone: c.patient.phone,
          age: computeAgeLabel(c.patient.dateOfBirth),
          gender: c.patient.gender,
        },
        packageSummary: latestPkg
          ? {
              name: latestPkg.package?.name,
              usedSessions: usedPkgSessions,
              totalSessions: totalPkgSessions,
              remainingSessions: remainingPkgSessions,
              expiryDate: latestPkg.expiryDate,
              isExpiringSoon,
            }
          : null,
        attendance: {
          attended,
          totalFinished: finished,
          attendancePercent,
        },
        goalsSummary: {
          totalStgs: stgs.length,
          achievedStgs: stgAchieved,
        },
        nextSession,
        lastCompletedSession: lastCompletedSession
          ? {
              id: lastCompletedSession.id,
              scheduledAt: lastCompletedSession.scheduledAt,
              noteStatus: lastNote?.status ?? 'MISSING',
            }
          : null,
        pendingSoapCount: casePendingSoapCount,
      };
    });

    const filteredRows = rows.filter((r: any) => {
      if (attentionFilter === 'pending_soap') return r.pendingSoapCount > 0;
      if (attentionFilter === 'expiring_package') return r.packageSummary?.isExpiringSoon;
      if (attentionFilter === 'low_attendance') return r.attendance.attendancePercent < 75;
      return true;
    });

    const overallAttendancePercent =
      totalFinished > 0 ? Math.round((totalAttended / totalFinished) * 100) : 100;

    return {
      kpis: {
        activeCasesCount: cases.length,
        sessionsThisWeekCount,
        pendingSoapNotesCount,
        expiringPackagesCount,
        overallAttendancePercent,
      },
      charts: {
        goalStatusMix: [
          { name: 'Achieved', value: goalStatusCounts.achieved },
          { name: 'Progressing', value: goalStatusCounts.progressing },
          { name: 'Plateau', value: goalStatusCounts.plateau },
          { name: 'Regressed', value: goalStatusCounts.regressed },
        ],
        byTherapyType: [...disciplineCounts.entries()].map(([name, value]) => ({ name, value })),
      },
      patients: filteredRows,
    };
  }
}

