import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { UsersService } from '../users/users.service';

const STAFF_USER_INCLUDE = {
  select: {
    id: true,
    email: true,
    status: true,
    lastLoginAt: true,
    roles: { include: { role: { select: { id: true, name: true } } } },
  },
};

@Injectable()
export class StaffService {
  constructor(
    @Inject('PRISMA_CLIENT') private prisma: any,
    private auditService: AuditService,
    private usersService: UsersService,
  ) {}

  async findMe(userId: string, clinicId: string) {
    const staff = await this.prisma.staffProfile.findFirst({
      where: { userId, clinicId },
      include: {
        schedules: true,
        user: STAFF_USER_INCLUDE,
      },
    });
    if (!staff) throw new NotFoundException('Staff profile not found for current user');
    return staff;
  }

  async listProvidersDirectory(clinicId: string) {
    const data = await this.prisma.staffProfile.findMany({
      where: {
        clinicId,
        isProvider: true,
        isActive: true,
        OR: [{ userId: null }, { user: { status: 'ACTIVE' } }],
      },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        userId: true,
        name: true,
        staffType: true,
        specialization: true,
        department: true,
      },
    });
    return { data };
  }

  async findById(id: string, clinicId: string) {
    const staff = await this.prisma.staffProfile.findFirst({
      where: { id, clinicId },
      include: {
        schedules: true,
        user: STAFF_USER_INCLUDE,
        appointments: {
          take: 5,
          orderBy: { appointmentAt: 'desc' },
        },
        therapyCases: {
          take: 5,
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!staff) throw new NotFoundException('Staff profile not found');
    return staff;
  }

  async findAll(params: {
    page?: number;
    limit?: number;
    search?: string;
    staffType?: string;
    isProvider?: boolean;
    hasLogin?: boolean;
    isActive?: boolean;
    clinicId: string;
  }) {
    const { page = 1, limit = 20, search, staffType, isProvider, hasLogin, isActive, clinicId } = params;
    const safePage = Math.max(1, page);
    const safeLimit = Math.min(Math.max(1, limit), 100);
    const skip = (safePage - 1) * safeLimit;

    await this.ensureClinicUsersInStaffMaster(clinicId);

    const where: Prisma.StaffProfileWhereInput = { clinicId };

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { employeeCode: { contains: search, mode: 'insensitive' } },
        { specialization: { contains: search, mode: 'insensitive' } },
        { qualification: { contains: search, mode: 'insensitive' } },
        { registrationNumber: { contains: search, mode: 'insensitive' } },
        { department: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search } },
      ];
    }

    if (staffType) where.staffType = staffType as any;
    if (isProvider !== undefined) where.isProvider = isProvider;
    if (isActive !== undefined) where.isActive = isActive;
    if (hasLogin === true) where.userId = { not: null };
    if (hasLogin === false) where.userId = null;

    const [data, total] = await Promise.all([
      this.prisma.staffProfile.findMany({
        where,
        skip,
        take: safeLimit,
        orderBy: { createdAt: 'desc' },
        include: {
          schedules: true,
          user: STAFF_USER_INCLUDE,
        },
      }),
      this.prisma.staffProfile.count({ where }),
    ]);

    return {
      data,
      meta: { page: safePage, limit: safeLimit, total, totalPages: Math.ceil(total / safeLimit) },
    };
  }

  /**
   * Ensure every clinic user (created directly in live or via Users) appears in
   * the Employee & Doctor Master. Idempotent: creates missing rows or links by email.
   */
  private async ensureClinicUsersInStaffMaster(clinicId: string) {
    try {
      const candidates = await this.prisma.user.findMany({
        where: { clinicId, isSystemSupport: false },
        select: {
          id: true,
          name: true,
          email: true,
          mobile: true,
          status: true,
          staffType: true,
          roles: { select: { role: { select: { name: true } } } },
        },
      });

      const clinicUsers = candidates.filter(
        (u: any) => !u.roles.some((r: any) => r.role?.name === 'SUPER_ADMIN'),
      );
      if (!clinicUsers.length) return;

      const userIds = clinicUsers.map((u: any) => u.id);
      const [linked, unlinked] = await Promise.all([
        this.prisma.staffProfile.findMany({ where: { clinicId, userId: { in: userIds } } }),
        this.prisma.staffProfile.findMany({ where: { clinicId, userId: null } }),
      ]);
      const byUserId = new Map<string, any>(linked.map((p: any) => [p.userId, p]));
      const byEmail = new Map<string, any>(
        unlinked
          .filter((p: any) => p.email)
          .map((p: any) => [String(p.email).toLowerCase(), p] as [string, any]),
      );

      const classify = (user: any) => {
        if (user.staffType) return user.staffType;
        const roleNames: string[] = user.roles.map((r: any) => String(r.role?.name || ''));
        if (roleNames.some((n) => /doctor|physician/i.test(n))) return 'DOCTOR';
        if (roleNames.some((n) => /therapist/i.test(n))) return 'THERAPIST';
        if (roleNames.some((n) => /reception/i.test(n))) return 'RECEPTIONIST';
        if (roleNames.some((n) => /billing/i.test(n))) return 'BILLING';
        if (roleNames.some((n) => /inventory/i.test(n))) return 'INVENTORY';
        if (roleNames.some((n) => /admin/i.test(n))) return 'ADMIN';
        return 'OTHER';
      };

      for (const user of clinicUsers) {
        if (byUserId.has(user.id)) continue;
        const staffType = classify(user);
        const isProvider = staffType === 'DOCTOR' || staffType === 'THERAPIST';
        const matchByEmail = user.email ? byEmail.get(String(user.email).toLowerCase()) : undefined;

        if (matchByEmail) {
          await this.prisma.staffProfile.update({
            where: { id: matchByEmail.id },
            data: { userId: user.id },
          });
          continue;
        }

        await this.prisma.staffProfile.create({
          data: {
            clinicId,
            userId: user.id,
            name: user.name,
            email: user.email,
            phone: user.mobile ?? undefined,
            staffType,
            isProvider,
            isActive: user.status !== 'INACTIVE',
          },
        });
      }
    } catch (error) {
      console.error('ensureClinicUsersInStaffMaster failed', error);
    }
  }

  async create(data: {
    userId?: string;
    employeeCode?: string;
    name: string;
    staffType: string;
    specialization?: string;
    qualification?: string;
    registrationNumber?: string;
    department?: string;
    phone?: string;
    email?: string;
    isProvider?: boolean;
    isActive?: boolean;
    clinicId: string;
  }) {
    if (data.userId) {
      const existing = await this.prisma.staffProfile.findUnique({ where: { userId: data.userId } });
      if (existing) throw new ConflictException('Staff profile already exists for this user');
    }

    if (data.email) {
      const existingEmail = await this.prisma.staffProfile.findFirst({
        where: { clinicId: data.clinicId, email: data.email },
      });
      if (existingEmail) throw new ConflictException('Email already registered');
    }

    const isProvider =
      data.isProvider !== undefined
        ? data.isProvider
        : data.staffType === 'DOCTOR' || data.staffType === 'THERAPIST';

    const staff = await this.prisma.staffProfile.create({
      data: {
        clinicId: data.clinicId,
        userId: data.userId,
        employeeCode: data.employeeCode,
        name: data.name,
        staffType: data.staffType as any,
        specialization: data.specialization,
        qualification: data.qualification,
        registrationNumber: data.registrationNumber,
        department: data.department,
        phone: data.phone,
        email: data.email,
        isProvider,
        isActive: data.isActive ?? true,
      },
      include: { schedules: true, user: STAFF_USER_INCLUDE },
    });

    await this.auditService.log({
      clinicId: data.clinicId,
      actorId: data.userId,
      action: 'STAFF_CREATED',
      entityType: 'StaffProfile',
      entityId: staff.id,
      result: 'SUCCESS',
      metadata: { name: staff.name, staffType: staff.staffType, isProvider: staff.isProvider },
    });

    return staff;
  }

  async update(id: string, clinicId: string, data: {
    employeeCode?: string;
    name?: string;
    staffType?: string;
    specialization?: string;
    qualification?: string;
    registrationNumber?: string;
    department?: string;
    phone?: string;
    email?: string;
    isProvider?: boolean;
    isActive?: boolean;
  }) {
    const staff = await this.findById(id, clinicId);

    if (data.email && data.email !== staff.email) {
      const existing = await this.prisma.staffProfile.findFirst({
        where: { clinicId, email: data.email, NOT: { id } },
      });
      if (existing) throw new ConflictException('Email already registered');
    }

    const updated = await this.prisma.staffProfile.update({
      where: { id },
      data: {
        ...(data.employeeCode !== undefined ? { employeeCode: data.employeeCode } : {}),
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.staffType !== undefined ? { staffType: data.staffType as any } : {}),
        ...(data.specialization !== undefined ? { specialization: data.specialization } : {}),
        ...(data.qualification !== undefined ? { qualification: data.qualification } : {}),
        ...(data.registrationNumber !== undefined ? { registrationNumber: data.registrationNumber } : {}),
        ...(data.department !== undefined ? { department: data.department } : {}),
        ...(data.phone !== undefined ? { phone: data.phone } : {}),
        ...(data.email !== undefined ? { email: data.email } : {}),
        ...(data.isProvider !== undefined ? { isProvider: data.isProvider } : {}),
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
      },
      include: { schedules: true, user: STAFF_USER_INCLUDE },
    });

    await this.auditService.log({
      clinicId,
      actorId: undefined,
      action: 'STAFF_UPDATED',
      entityType: 'StaffProfile',
      entityId: id,
      result: 'SUCCESS',
      metadata: { changedFields: Object.keys(data), name: updated.name },
    });

    return updated;
  }

  async createLoginForStaff(
    staffId: string,
    clinicId: string,
    data: {
      email?: string;
      password: string;
      mobile?: string;
      username?: string;
      roleIds?: string[];
    },
    createdBy?: string,
  ) {
    const staff = await this.findById(staffId, clinicId);
    if (staff.userId) {
      throw new ConflictException('This employee already has a user login');
    }
    const email = (data.email ?? staff.email ?? '').trim();
    if (!email) {
      throw new BadRequestException('Email is required to create a user login');
    }
    if (!data.password || data.password.length < 6) {
      throw new BadRequestException('Password must be at least 6 characters');
    }

    const createdUser = await this.usersService.create({
      clinicId,
      staffId: staff.id,
      name: staff.name,
      email,
      password: data.password,
      mobile: data.mobile ?? staff.phone ?? undefined,
      username: data.username,
      staffType: staff.staffType,
      roleIds: data.roleIds,
    });

    await this.auditService.log({
      clinicId,
      actorId: createdBy,
      action: 'STAFF_LOGIN_CREATED',
      entityType: 'StaffProfile',
      entityId: staff.id,
      result: 'SUCCESS',
      metadata: { userId: createdUser.id, email },
    });

    return this.findById(staff.id, clinicId);
  }

  async getSchedule(staffId: string, clinicId: string) {
    await this.findById(staffId, clinicId);

    return this.prisma.providerSchedule.findMany({
      where: { staffId },
      orderBy: { dayOfWeek: 'asc' },
    });
  }

  async setSchedule(staffId: string, clinicId: string, schedules: {
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    isAvailable?: boolean;
  }[]) {
    await this.findById(staffId, clinicId);

    await this.prisma.providerSchedule.deleteMany({ where: { staffId } });

    await this.prisma.providerSchedule.createMany({
      data: schedules.map(s => ({
        staffId,
        dayOfWeek: s.dayOfWeek,
        startTime: s.startTime,
        endTime: s.endTime,
        isAvailable: s.isAvailable ?? true,
      })),
    });

    await this.auditService.log({
      clinicId,
      actorId: undefined,
      action: 'STAFF_SCHEDULE_UPDATED',
      entityType: 'StaffProfile',
      entityId: staffId,
      result: 'SUCCESS',
      metadata: { scheduleCount: schedules.length },
    });

    return this.prisma.providerSchedule.findMany({
      where: { staffId },
      orderBy: { dayOfWeek: 'asc' },
    });
  }

  async delete(id: string, clinicId: string) {
    const staff = await this.findById(id, clinicId);

    const appointmentCount = await this.prisma.appointment.count({
      where: { providerId: id, clinicId },
    });
    const therapyCaseCount = await this.prisma.therapyCase.count({
      where: { therapistId: id, clinicId },
    });

    if (appointmentCount > 0 || therapyCaseCount > 0) {
      throw new ConflictException('Cannot delete staff with active appointments or therapy cases');
    }

    await this.prisma.staffProfile.delete({ where: { id } });

    await this.auditService.log({
      clinicId,
      actorId: undefined,
      action: 'STAFF_DELETED',
      entityType: 'StaffProfile',
      entityId: id,
      result: 'SUCCESS',
      metadata: { name: staff.name },
    });

    return { message: 'Staff profile deleted successfully' };
  }
}
