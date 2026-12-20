import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  Inject,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import { Prisma, PrismaClient, UserStatus, StaffType } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { SubscriptionService } from '../subscription/subscription.service';

const SENSITIVE_USER_FIELDS = [
  'passwordHash',
  'refreshTokenHash',
  'refreshTokenId',
  'resetTokenHash',
  'resetTokenId',
  'resetTokenExpiresAt',
  'supportPasswordEnc',
] as const;

const PLATFORM_ONLY_ROLES = new Set(['SUPER_ADMIN']);

@Injectable()
export class UsersService {
  constructor(
    @Inject('PRISMA_CLIENT') private prisma: PrismaClient,
    private auditService: AuditService,
    private subscriptionService: SubscriptionService,
  ) {}

  /**
   * Doctors/therapists are selectable as providers (therapy registration, sessions,
   * appointments) only when a StaffProfile exists for the user. Keep it in sync.
   */
  private async syncProviderStaffProfile(user: {
    id: string;
    clinicId: string | null;
    name: string;
    email: string;
    mobile?: string | null;
    staffType: StaffType | null;
  }) {
    const staffType: StaffType = user.staffType ?? 'OTHER';
    const isProvider = staffType === 'DOCTOR' || staffType === 'THERAPIST';
    const existing = await this.prisma.staffProfile.findUnique({ where: { userId: user.id } });

    if (!user.clinicId) return;

    if (existing) {
      await this.prisma.staffProfile.update({
        where: { id: existing.id },
        data: {
          name: user.name,
          email: user.email,
          ...(user.mobile ? { phone: user.mobile } : {}),
          staffType,
          isProvider,
        },
      });
      return;
    }

    await this.prisma.staffProfile.create({
      data: {
        clinicId: user.clinicId,
        userId: user.id,
        name: user.name,
        staffType,
        email: user.email,
        phone: user.mobile ?? undefined,
        isProvider,
      },
    });
  }

  private async assertNoPlatformOnlyRoles(roleIds: string[] | undefined) {
    if (!roleIds?.length) return;
    const banned = await this.prisma.role.findMany({
      where: { id: { in: roleIds }, name: { in: [...PLATFORM_ONLY_ROLES] } },
      select: { name: true },
    });
    if (banned.length) {
      throw new BadRequestException(
        'SUPER_ADMIN is reserved for the platform application owner and cannot be assigned to clinic users.',
      );
    }
  }

  async findById(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: {
        roles: {
          include: {
            role: {
              include: { rolePermissions: { include: { permission: true } } },
            },
          },
        },
        userPermissions: { include: { permission: true } },
      },
    });
    if (!user) return null;
    return this.sanitizeUser(user);
  }

  async findByEmail(email: string) {
    return this.prisma.user.findUnique({
      where: { email },
      include: {
        roles: {
          include: {
            role: {
              include: { rolePermissions: { include: { permission: true } } },
            },
          },
        },
        userPermissions: { include: { permission: true } },
      },
    });
  }

  async findByEmailOrUsername(identifier: string) {
    const clean = identifier.trim();
    return this.prisma.user.findFirst({
      where: {
        OR: [
          { email: { equals: clean, mode: 'insensitive' } },
          { username: { equals: clean, mode: 'insensitive' } },
        ],
      },
      include: {
        roles: {
          include: {
            role: {
              include: { rolePermissions: { include: { permission: true } } },
            },
          },
        },
        userPermissions: { include: { permission: true } },
      },
    });
  }

  async findByUsername(username: string) {
    return this.prisma.user.findUnique({
      where: { username },
      include: {
        roles: { include: { role: true } },
      },
    });
  }

  async findAll(params: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
    clinicId: string;
  }) {
    const { page = 1, limit = 20, search, status, clinicId } = params;
    const safePage = Math.max(1, page);
    const safeLimit = Math.min(Math.max(1, limit), 100);
    const skip = (safePage - 1) * safeLimit;

    const where: Prisma.UserWhereInput = { clinicId, isSystemSupport: false };

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { mobile: { contains: search } },
      ];
    }

    if (status) {
      where.status = status as UserStatus;
    }

    const [data, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        skip,
        take: safeLimit,
        orderBy: { createdAt: 'desc' },
        include: {
          roles: { include: { role: true } },
        },
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      data: data.map((u: any) => this.sanitizeUser(u)),
      meta: { page: safePage, limit: safeLimit, total, totalPages: Math.ceil(total / safeLimit) },
    };
  }

  async create(data: {
    email: string;
    password: string;
    name: string;
    username?: string;
    mobile?: string;
    staffType?: string;
    roleIds?: string[];
    staffId?: string;
    clinicId: string;
  }) {
    const existing = await this.prisma.user.findUnique({ where: { email: data.email } });
    if (existing) throw new ConflictException('Email already in use');

    if (data.staffId) {
      const targetStaff = await this.prisma.staffProfile.findFirst({
        where: { id: data.staffId, clinicId: data.clinicId },
      });
      if (!targetStaff) throw new NotFoundException('Employee profile not found');
      if (targetStaff.userId) {
        throw new ConflictException('This employee already has a user login');
      }
    }

    await this.assertNoPlatformOnlyRoles(data.roleIds);

    await this.subscriptionService.assertClinicUserSeatAvailable(data.clinicId, {
      staffType: data.staffType,
      roleIds: data.roleIds,
    });

    const passwordHash = await argon2.hash(data.password);
    const roleIds = data.roleIds || [];

    const user = await this.prisma.user.create({
      data: {
        clinicId: data.clinicId,
        email: data.email,
        username: data.username,
        mobile: data.mobile,
        name: data.name,
        passwordHash,
        staffType: data.staffType as any,
        roles: roleIds.length
          ? { create: roleIds.map((roleId) => ({ roleId })) }
          : undefined,
      },
      include: { roles: { include: { role: true } } },
    });

    if (data.staffId) {
      await this.prisma.staffProfile.update({
        where: { id: data.staffId },
        data: {
          userId: user.id,
          email: data.email,
          ...(data.mobile ? { phone: data.mobile } : {}),
        },
      });
    } else {
      await this.syncProviderStaffProfile(user);
    }

    return this.sanitizeUser(user);
  }

  async findByIdInClinic(id: string, clinicId: string) {
    const user = await this.findById(id);
    if (!user || user.clinicId !== clinicId) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async update(
    id: string,
    data: {
      name?: string;
      mobile?: string;
      email?: string;
      username?: string;
      staffType?: StaffType;
      status?: UserStatus;
    },
    clinicId: string,
  ) {
    const user = await this.prisma.user.findFirst({ where: { id, clinicId } });
    if (!user) throw new NotFoundException('User not found');

    if (data.email && data.email !== user.email) {
      const existing = await this.prisma.user.findUnique({ where: { email: data.email } });
      if (existing) throw new ConflictException('Email already in use');
    }
    if (data.username && data.username !== user.username) {
      const existing = await this.prisma.user.findUnique({ where: { username: data.username } });
      if (existing) throw new ConflictException('Username already in use');
    }

    const wasAdmin =
      user.staffType === 'ADMIN' ||
      (await this.prisma.userRole.findFirst({
        where: { userId: id, role: { name: 'ADMIN' } },
      }));
    if (
      data.staffType === 'ADMIN' &&
      user.staffType !== 'ADMIN' &&
      !wasAdmin &&
      user.clinicId
    ) {
      await this.subscriptionService.assertClinicUserSeatAvailable(user.clinicId, {
        staffType: 'ADMIN',
      });
    }
    if (
      data.status === 'ACTIVE' &&
      user.status === 'INACTIVE' &&
      user.clinicId
    ) {
      await this.subscriptionService.assertClinicUserSeatAvailable(user.clinicId, {
        staffType: user.staffType ?? undefined,
        roleIds: (
          await this.prisma.userRole.findMany({
            where: { userId: id },
            select: { roleId: true },
          })
        ).map((r) => r.roleId),
      });
    }

    // Explicit allowlist — never spread request body into Prisma
    const updated = await this.prisma.user.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.mobile !== undefined ? { mobile: data.mobile } : {}),
        ...(data.email !== undefined ? { email: data.email } : {}),
        ...(data.username !== undefined ? { username: data.username } : {}),
        ...(data.staffType !== undefined ? { staffType: data.staffType } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
      },
      include: { roles: { include: { role: true } } },
    });

    await this.syncProviderStaffProfile(updated);

    return this.sanitizeUser(updated);
  }

  async assignRoles(userId: string, roleIds: string[], actorId: string | undefined, clinicId: string) {
    const user = await this.prisma.user.findFirst({ where: { id: userId, clinicId } });
    if (!user) throw new NotFoundException('User not found');

    await this.assertNoPlatformOnlyRoles(roleIds);

    if (user.clinicId && user.status !== 'INACTIVE') {
      const adminRole = await this.prisma.role.findUnique({ where: { name: 'ADMIN' } });
      const wasAdmin =
        user.staffType === 'ADMIN' ||
        (await this.prisma.userRole.findFirst({
          where: { userId, role: { name: 'ADMIN' } },
        }));
      const willBeAdmin =
        user.staffType === 'ADMIN' ||
        (adminRole ? roleIds.includes(adminRole.id) : false);
      if (!wasAdmin && willBeAdmin) {
        await this.subscriptionService.assertClinicUserSeatAvailable(user.clinicId, {
          staffType: user.staffType ?? undefined,
          roleIds,
        });
      }
    }

    const before = await this.prisma.userRole.findMany({
      where: { userId },
      select: { roleId: true },
    });

    await this.prisma.userRole.deleteMany({ where: { userId } });
    await this.prisma.userRole.createMany({
      data: roleIds.map((roleId) => ({ userId, roleId })),
      skipDuplicates: true,
    });

    await this.auditService.log({
      action: 'PERMISSION_CHANGED',
      entityType: 'user',
      entityId: userId,
      result: 'SUCCESS',
      actorId,
      metadata: {
        change: 'assign_roles',
        before: before.map((b) => b.roleId),
        after: roleIds,
      },
    });

    return this.findById(userId);
  }

  async removeRole(userId: string, roleId: string, actorId: string | undefined, clinicId: string) {
    await this.findByIdInClinic(userId, clinicId);
    await this.prisma.userRole.deleteMany({ where: { userId, roleId } });
    await this.auditService.log({
      action: 'PERMISSION_CHANGED',
      entityType: 'user',
      entityId: userId,
      result: 'SUCCESS',
      actorId,
      metadata: { change: 'remove_role', roleId },
    });
  }

  async setPermission(
    userId: string,
    permissionId: string,
    granted: boolean,
    actorId: string | undefined,
    clinicId: string,
  ) {
    await this.findByIdInClinic(userId, clinicId);
    await this.prisma.userPermission.upsert({
      where: { userId_permissionId: { userId, permissionId } },
      update: { granted },
      create: { userId, permissionId, granted },
    });
    await this.auditService.log({
      action: 'PERMISSION_CHANGED',
      entityType: 'user',
      entityId: userId,
      result: 'SUCCESS',
      actorId,
      metadata: { change: 'set_permission', permissionId, granted },
    });
  }

  async removePermission(
    userId: string,
    permissionId: string,
    actorId: string | undefined,
    clinicId: string,
  ) {
    await this.findByIdInClinic(userId, clinicId);
    await this.prisma.userPermission.deleteMany({ where: { userId, permissionId } });
    await this.auditService.log({
      action: 'PERMISSION_CHANGED',
      entityType: 'user',
      entityId: userId,
      result: 'SUCCESS',
      actorId,
      metadata: { change: 'remove_permission', permissionId },
    });
  }

  async getAccessProfile(userId: string, clinicId: string) {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, clinicId },
      select: {
        id: true,
        name: true,
        email: true,
        staffType: true,
        status: true,
        roles: {
          include: {
            role: {
              include: {
                rolePermissions: { select: { permissionId: true } },
              },
            },
          },
        },
        userPermissions: {
          select: { permissionId: true, granted: true },
        },
      },
    });
    if (!user) throw new NotFoundException('User not found');

    const roleIds = user.roles.map((r: any) => r.roleId);
    const rolePermissionSet = new Set<string>();
    for (const r of user.roles) {
      for (const rp of r.role?.rolePermissions || []) {
        rolePermissionSet.add(rp.permissionId);
      }
    }

    const effectiveSet = new Set<string>(rolePermissionSet);
    for (const up of user.userPermissions) {
      if (up.granted) effectiveSet.add(up.permissionId);
      else effectiveSet.delete(up.permissionId);
    }

    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        staffType: user.staffType,
        status: user.status,
      },
      roleIds,
      rolePermissionIds: [...rolePermissionSet],
      userOverrides: user.userPermissions,
      effectivePermissionIds: [...effectiveSet],
    };
  }

  async saveAccessProfile(
    userId: string,
    data: { roleIds?: string[]; effectivePermissionIds: string[] },
    actorId: string | undefined,
    clinicId: string,
  ) {
    const existing = await this.prisma.user.findFirst({
      where: { id: userId, clinicId },
      include: { roles: { select: { roleId: true } } },
    });
    if (!existing) throw new NotFoundException('User not found');
    if (existing.isSystemSupport) {
      throw new BadRequestException('Platform support users cannot be modified by clinic admins.');
    }

    const nextRoleIds = data.roleIds ?? existing.roles.map((r: any) => r.roleId);
    await this.assertNoPlatformOnlyRoles(nextRoleIds);

    if (actorId) {
      const actor = await this.prisma.user.findUnique({
        where: { id: actorId },
        include: {
          roles: { include: { role: { include: { rolePermissions: true } } } },
          userPermissions: true,
        },
      });
      const actorIsAdmin = actor?.roles?.some((ur: any) => ur.role?.name === 'ADMIN' || ur.role?.name === 'SUPER_ADMIN');
      if (actor && !actorIsAdmin) {
        const actorPerms = new Set<string>();
        for (const ur of actor.roles || []) {
          for (const rp of ur.role?.rolePermissions || []) {
            if (rp.granted) actorPerms.add(rp.permissionId);
          }
        }
        for (const up of actor.userPermissions || []) {
          if (up.granted) actorPerms.add(up.permissionId);
          else actorPerms.delete(up.permissionId);
        }
        for (const pid of data.effectivePermissionIds || []) {
          if (!actorPerms.has(pid)) {
            throw new BadRequestException('Cannot grant permissions you do not hold yourself.');
          }
        }
      }
    }

    if (data.roleIds) {
      const adminRole = await this.prisma.role.findUnique({ where: { name: 'ADMIN' } });
      const wasAdmin =
        existing.staffType === 'ADMIN' ||
        (adminRole ? existing.roles.some((r: any) => r.roleId === adminRole.id) : false);
      const willBeAdmin =
        existing.staffType === 'ADMIN' ||
        (adminRole ? nextRoleIds.includes(adminRole.id) : false);
      if (!wasAdmin && willBeAdmin && existing.status !== 'INACTIVE') {
        await this.subscriptionService.assertClinicUserSeatAvailable(clinicId, {
          staffType: existing.staffType ?? undefined,
          roleIds: nextRoleIds,
        });
      }
    }

    const rolePerms = await this.prisma.rolePermission.findMany({
      where: { roleId: { in: nextRoleIds } },
      select: { permissionId: true },
    });
    const rolePermSet = new Set<string>(rolePerms.map((rp: any) => rp.permissionId));
    const desiredSet = new Set<string>(data.effectivePermissionIds || []);

    const overrides: Array<{ userId: string; permissionId: string; granted: boolean }> = [];
    for (const pid of desiredSet) {
      if (!rolePermSet.has(pid)) {
        overrides.push({ userId, permissionId: pid, granted: true });
      }
    }
    for (const pid of rolePermSet) {
      if (!desiredSet.has(pid)) {
        overrides.push({ userId, permissionId: pid, granted: false });
      }
    }

    await this.prisma.$transaction(async (tx: any) => {
      if (data.roleIds) {
        await tx.userRole.deleteMany({ where: { userId } });
        if (nextRoleIds.length > 0) {
          await tx.userRole.createMany({
            data: nextRoleIds.map((roleId) => ({ userId, roleId })),
            skipDuplicates: true,
          });
        }
      }
      await tx.userPermission.deleteMany({ where: { userId } });
      if (overrides.length > 0) {
        await tx.userPermission.createMany({ data: overrides });
      }
    });

    await this.auditService.log({
      clinicId,
      action: 'PERMISSION_CHANGED',
      entityType: 'user',
      entityId: userId,
      result: 'SUCCESS',
      actorId,
      metadata: {
        change: 'save_access_profile',
        roleIds: nextRoleIds,
        grants: overrides.filter((o) => o.granted).length,
        denies: overrides.filter((o) => !o.granted).length,
      },
    });

    return this.getAccessProfile(userId, clinicId);
  }

  async disable(id: string, clinicId: string) {
    return this.update(id, { status: 'INACTIVE' }, clinicId);
  }

  async setPassword(
    id: string,
    newPassword: string,
    actorId: string | undefined,
    clinicId: string,
  ) {
    const user = await this.prisma.user.findFirst({ where: { id, clinicId } });
    if (!user) throw new NotFoundException('User not found');
    if (user.isSystemSupport) {
      throw new BadRequestException('Platform support users cannot be modified by clinic admins.');
    }

    const passwordHash = await argon2.hash(newPassword);
    await this.prisma.user.update({
      where: { id },
      data: {
        passwordHash,
        refreshTokenHash: null,
        refreshTokenId: null,
        resetTokenHash: null,
        resetTokenId: null,
        resetTokenExpiresAt: null,
      },
    });

    await this.auditService.log({
      clinicId,
      action: 'PASSWORD_RESET_BY_ADMIN',
      entityType: 'user',
      entityId: id,
      result: 'SUCCESS',
      actorId,
      metadata: { change: 'admin_set_password' },
    });

    return { success: true };
  }

  private sanitizeUser(user: any) {
    const sanitized = { ...user };
    for (const key of SENSITIVE_USER_FIELDS) {
      delete sanitized[key];
    }
    return sanitized;
  }
}
