import { describe, expect, it, vi } from 'vitest';
import { ForbiddenException, BadRequestException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissionsGuard } from './permissions.guard';
import { StaffService } from '../../modules/staff/staff.service';
import { UsersService } from '../../modules/users/users.service';
import { DoctorDashboardService } from '../../modules/dashboard/doctor-dashboard.service';

describe('Security Access & Authorization Guardrails', () => {
  describe('PermissionsGuard', () => {
    it('blocks non-admin user lacking staff.view or users.view', () => {
      const reflector = {
        getAllAndOverride: vi.fn().mockReturnValue(['staff.view']),
      } as unknown as Reflector;
      const guard = new PermissionsGuard(reflector);

      const ctx = {
        getHandler: () => ({}),
        getClass: () => ({}),
        switchToHttp: () => ({
          getRequest: () => ({
            user: {
              sub: 'u_doc_1',
              roles: ['DOCTOR'],
              permissions: ['patients.view', 'therapy.case.view'],
            },
          }),
        }),
      } as any;

      expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
    });

    it('allows ADMIN role', () => {
      const reflector = {
        getAllAndOverride: vi.fn().mockReturnValue(['users.view']),
      } as unknown as Reflector;
      const guard = new PermissionsGuard(reflector);

      const ctx = {
        getHandler: () => ({}),
        getClass: () => ({}),
        switchToHttp: () => ({
          getRequest: () => ({
            user: { sub: 'u_admin', roles: ['ADMIN'], permissions: [] },
          }),
        }),
      } as any;

      expect(guard.canActivate(ctx)).toBe(true);
    });
  });

  describe('StaffService least-privilege & pagination caps', () => {
    it('caps limit at 100 in findAll', async () => {
      const prisma = {
        user: { findMany: vi.fn().mockResolvedValue([]) },
        staffProfile: {
          findMany: vi.fn().mockResolvedValue([]),
          count: vi.fn().mockResolvedValue(0),
        },
      };
      const service = new StaffService(prisma as any, {} as any, {} as any);
      const res = await service.findAll({ clinicId: 'c1', page: 1, limit: 999999 });
      expect(prisma.staffProfile.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 100, skip: 0 }),
      );
      expect(res.meta.limit).toBe(100);
    });

    it('listProvidersDirectory selects only minimal non-sensitive fields', async () => {
      const prisma = {
        staffProfile: {
          findMany: vi.fn().mockResolvedValue([
            { id: 's1', userId: 'u1', name: 'Dr. A', staffType: 'DOCTOR', specialization: 'SLP', department: 'Speech' },
          ]),
        },
      };
      const service = new StaffService(prisma as any, {} as any, {} as any);
      await service.listProvidersDirectory('c1');
      expect(prisma.staffProfile.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            clinicId: 'c1',
            isProvider: true,
            isActive: true,
            OR: [{ userId: null }, { user: { status: 'ACTIVE' } }],
          },
          select: {
            id: true,
            userId: true,
            name: true,
            staffType: true,
            specialization: true,
            department: true,
          },
        }),
      );
    });
  });

  describe('UsersService sanitization & privilege escalation guardrails', () => {
    it('strips sensitive fields and caps limit at 100 in findAll', async () => {
      const prisma = {
        user: {
          findMany: vi.fn().mockResolvedValue([
            {
              id: 'u1',
              email: 'a@b.com',
              passwordHash: 'secret_hash',
              refreshTokenHash: 'secret_rt',
              supportPasswordEnc: 'secret_enc',
              roles: [],
            },
          ]),
          count: vi.fn().mockResolvedValue(1),
        },
      };
      const service = new UsersService(prisma as any, {} as any, {} as any);
      const res = await service.findAll({ clinicId: 'c1', page: 1, limit: 50000 });
      expect(res.meta.limit).toBe(100);
      expect(res.data[0].passwordHash).toBeUndefined();
      expect(res.data[0].refreshTokenHash).toBeUndefined();
      expect(res.data[0].supportPasswordEnc).toBeUndefined();
    });

    it('blocks non-admin from granting permissions they do not hold', async () => {
      const prisma = {
        user: {
          findFirst: vi.fn().mockResolvedValue({ id: 'u2', clinicId: 'c1', isSystemSupport: false, roles: [] }),
          findUnique: vi.fn().mockResolvedValue({
            id: 'u_actor',
            roles: [{ role: { name: 'RECEPTIONIST', rolePermissions: [{ permissionId: 'p1', granted: true }] } }],
            userPermissions: [],
          }),
        },
        role: { findMany: vi.fn().mockResolvedValue([]) },
      };
      const service = new UsersService(prisma as any, {} as any, {} as any);
      await expect(
        service.saveAccessProfile('u2', { effectivePermissionIds: ['p1', 'p_admin_only'] }, 'u_actor', 'c1'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('DoctorDashboardService cross-doctor IDOR protection', () => {
    it('ignores doctorId query param for non-admin users', async () => {
      const prisma = {
        staffProfile: {
          findFirst: vi.fn().mockResolvedValue({ id: 'stf_own', name: 'Dr. Own', staffType: 'DOCTOR' }),
          findMany: vi.fn().mockResolvedValue([]),
        },
        opCase: { findMany: vi.fn().mockResolvedValue([]) },
        appointment: { findMany: vi.fn().mockResolvedValue([]), count: vi.fn().mockResolvedValue(0) },
        therapySession: { findMany: vi.fn().mockResolvedValue([]) },
        therapyCase: { findMany: vi.fn().mockResolvedValue([]), count: vi.fn().mockResolvedValue(0) },
        patient: { count: vi.fn().mockResolvedValue(0) },
      };
      const service = new DoctorDashboardService(prisma as any);
      await service.getDoctorPerformance({
        clinicId: 'c1',
        userId: 'u_doc_own',
        roles: ['DOCTOR'],
        doctorId: 'stf_other_doctor',
      });
      expect(prisma.staffProfile.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({ where: { clinicId: 'c1', userId: 'u_doc_own' } }),
      );
    });
  });
});

