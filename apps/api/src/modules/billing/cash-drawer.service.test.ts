import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { CashDrawerService } from './cash-drawer.service';

function makeMockPrisma() {
  return {
    cashDrawerSession: {
      findFirst: vi.fn(),
      findMany: vi.fn().mockResolvedValue([]),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    payment: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    refund: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    user: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    $transaction: vi.fn(async (fn: any) => fn(prisma)),
  };
}

let prisma: ReturnType<typeof makeMockPrisma>;
let auditService: { log: ReturnType<typeof vi.fn> };
let service: CashDrawerService;

const receptionist = {
  sub: 'user_rec',
  clinicId: 'clinic_1',
  roles: ['RECEPTIONIST'],
  permissions: ['billing.payment.view'],
};

const admin = {
  sub: 'user_admin',
  clinicId: 'clinic_1',
  roles: ['ADMIN'],
  permissions: ['billing.payment.view', 'reports.view'],
};

describe('CashDrawerService', () => {
  beforeEach(() => {
    prisma = makeMockPrisma();
    prisma.$transaction.mockImplementation(async (fn: any) => fn(prisma));
    auditService = { log: vi.fn().mockResolvedValue(undefined) };
    service = new CashDrawerService(prisma, auditService as any);
  });

  it('rejects opening a negative float', async () => {
    await expect(service.openDrawer(receptionist, { openingFloat: -100 })).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('prevents opening a second drawer while one is already OPEN', async () => {
    prisma.cashDrawerSession.findFirst.mockResolvedValue({
      id: 'cd_1',
      openedAt: new Date(),
      shiftDate: '2026-12-19',
    });

    await expect(service.openDrawer(receptionist, { openingFloat: 1000 })).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(prisma.cashDrawerSession.create).not.toHaveBeenCalled();
  });

  it('requires varianceReason when counted cash differs from expected cash', async () => {
    const openedAt = new Date('2026-12-19T03:30:00Z');
    prisma.cashDrawerSession.findFirst.mockResolvedValue({
      id: 'cd_1',
      clinicId: 'clinic_1',
      userId: 'user_rec',
      shiftDate: '2026-12-19',
      status: 'OPEN',
      openedAt,
      openingFloat: 1000,
    });
    prisma.payment.findMany.mockResolvedValue([
      { id: 'p1', amount: 500, method: 'CASH', paidAt: new Date(), invoice: { invoiceNumber: 'INV-1', items: [] } },
      { id: 'p2', amount: 800, method: 'UPI', paidAt: new Date(), invoice: { invoiceNumber: 'INV-2', items: [] } },
    ]);
    prisma.refund.findMany.mockResolvedValue([
      { id: 'r1', amount: 100, refundedAt: new Date(), payment: { method: 'CASH' }, invoice: { invoiceNumber: 'INV-1', patient: { name: 'A', patientNumber: 'P1' } } },
    ]);

    // Expected cash = 1000 + 500 - 100 = 1400. Counting 1350 => variance -50.
    await expect(
      service.submitDrawer(receptionist, 'cd_1', { countedCash: 1350 }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('submits shift handover cleanly with exact denomination snapshot and treats unlinked refund as cash', async () => {
    const openedAt = new Date('2026-12-19T03:30:00Z');
    prisma.cashDrawerSession.findFirst.mockResolvedValue({
      id: 'cd_1',
      clinicId: 'clinic_1',
      userId: 'user_rec',
      shiftDate: '2026-12-19',
      status: 'OPEN',
      openedAt,
      openingFloat: 1000,
    });
    prisma.payment.findMany.mockResolvedValue([
      { id: 'p1', amount: 600, method: 'CASH', paidAt: new Date(), invoice: { invoiceNumber: 'INV-1', items: [] } },
      { id: 'p2', amount: 400, method: 'CARD', paidAt: new Date(), invoice: { invoiceNumber: 'INV-2', items: [] } },
    ]);
    prisma.refund.findMany.mockResolvedValue([
      // unlinked refund (no payment relation) conservatively deducted from expected cash
      { id: 'r1', amount: 100, refundedAt: new Date(), payment: null, invoice: { invoiceNumber: 'INV-1', patient: { name: 'A', patientNumber: 'P1' } } },
    ]);
    prisma.cashDrawerSession.updateMany.mockResolvedValue({ count: 1 });
    prisma.cashDrawerSession.findUnique.mockResolvedValue({
      id: 'cd_1',
      clinicId: 'clinic_1',
      userId: 'user_rec',
      shiftDate: '2026-12-19',
      status: 'SUBMITTED',
      openedAt,
      openingFloat: 1000,
      expectedCash: 1500,
      countedCash: 1500,
      variance: 0,
      systemCashCollected: 600,
      systemCardCollected: 400,
      systemUpiCollected: 0,
      systemOtherCollected: 0,
      systemRefundTotal: 100,
      systemCashRefund: 100,
      paymentCount: 2,
      refundCount: 1,
    });

    const result = await service.submitDrawer(receptionist, 'cd_1', {
      countedCash: 1500,
      denominations: { '500': 3, coins: 0 },
      handedOverToName: 'Clinic Manager',
    });

    expect(prisma.cashDrawerSession.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'cd_1', clinicId: 'clinic_1', status: 'OPEN' },
        data: expect.objectContaining({
          status: 'SUBMITTED',
          expectedCash: 1500,
          countedCash: 1500,
          variance: 0,
          systemCashRefund: 100,
          handedOverToName: 'Clinic Manager',
        }),
      }),
    );
    expect(result.status).toBe('SUBMITTED');
    expect(auditService.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'CASH_DRAWER_SUBMITTED' }),
    );
  });

  it('prevents double-submit race condition when updateMany returns count 0', async () => {
    prisma.cashDrawerSession.findFirst.mockResolvedValue({
      id: 'cd_1',
      clinicId: 'clinic_1',
      userId: 'user_rec',
      shiftDate: '2026-12-19',
      status: 'OPEN',
      openedAt: new Date(),
      openingFloat: 500,
    });
    prisma.cashDrawerSession.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service.submitDrawer(receptionist, 'cd_1', { countedCash: 500 }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('blocks non-owner non-admin from submitting another user drawer', async () => {
    prisma.cashDrawerSession.findFirst.mockResolvedValue({
      id: 'cd_other',
      clinicId: 'clinic_1',
      userId: 'user_other',
      status: 'OPEN',
      openedAt: new Date(),
      openingFloat: 500,
    });

    await expect(
      service.submitDrawer(receptionist, 'cd_other', { countedCash: 500 }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('blocks non-admin from verifying or reopening a drawer', async () => {
    await expect(
      service.verifyDrawer(receptionist, 'cd_1', { decision: 'VERIFIED' }),
    ).rejects.toBeInstanceOf(ForbiddenException);

    await expect(
      service.reopenDrawer(receptionist, 'cd_1', { reason: 'fix' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('aggregates user-wise collection with proportional category split and unattributed bucket', async () => {
    prisma.user.findMany.mockResolvedValue([
      { id: 'u1', name: 'Priya Front', email: 'priya@c.in', staffType: 'RECEPTIONIST' },
      { id: 'u2', name: 'Karthik Bill', email: 'karthik@c.in', staffType: 'BILLING' },
    ]);
    prisma.payment.findMany.mockResolvedValue([
      {
        id: 'p1',
        createdBy: 'u1',
        amount: 500,
        method: 'CASH',
        paidAt: new Date('2026-12-19T05:00:00Z'),
        status: 'SUCCESS',
        patient: { id: 'pt1', name: 'Ravi', patientNumber: 'P001' },
        invoice: {
          id: 'i1',
          invoiceNumber: 'INV-1',
          items: [{ billableType: 'OP_VISIT', lineTotal: 500 }],
        },
      },
      {
        id: 'p2',
        createdBy: 'u2',
        amount: 1000,
        method: 'UPI',
        paidAt: new Date('2026-12-19T06:00:00Z'),
        status: 'SUCCESS',
        patient: { id: 'pt2', name: 'Meena', patientNumber: 'P002' },
        invoice: {
          id: 'i2',
          invoiceNumber: 'INV-2',
          items: [
            { billableType: 'PRODUCT', lineTotal: 750 },
            { billableType: 'LAB_TEST', lineTotal: 250 },
          ],
        },
      },
      {
        id: 'p3',
        createdBy: null,
        amount: 200,
        method: 'CASH',
        paidAt: new Date('2026-12-19T07:00:00Z'),
        status: 'SUCCESS',
        patient: { id: 'pt3', name: 'Legacy', patientNumber: 'P003' },
        invoice: { id: 'i3', invoiceNumber: 'INV-3', items: [] },
      },
    ]);
    prisma.refund.findMany.mockResolvedValue([
      {
        id: 'r1',
        createdBy: 'u1',
        amount: 100,
        refundedAt: new Date('2026-12-19T08:00:00Z'),
        payment: { method: 'CASH' },
        invoice: { id: 'i1', invoiceNumber: 'INV-1', patient: { id: 'pt1', name: 'Ravi', patientNumber: 'P001' } },
      },
    ]);
    prisma.cashDrawerSession.findMany.mockResolvedValue([
      {
        id: 'cd_u1',
        userId: 'u1',
        status: 'VERIFIED',
        openingFloat: 1000,
        expectedCash: 1400,
        countedCash: 1390,
        variance: -10,
      },
    ]);

    const report = await service.userCollectionReport(admin, {
      period: 'custom',
      startDate: '2026-12-19',
      endDate: '2026-12-19',
    });

    expect(report.summary.grossCollected).toBe(1700);
    expect(report.summary.refunded).toBe(100);
    expect(report.summary.netCollected).toBe(1600);
    expect(report.summary.cashTotal).toBe(700);
    expect(report.summary.upiTotal).toBe(1000);
    expect(report.summary.totalVariance).toBe(-10);

    const u1 = report.byUser.find((u) => u.userId === 'u1');
    expect(u1?.netCollected).toBe(400);
    expect(u1?.countedCash).toBe(1390);
    expect(u1?.variance).toBe(-10);

    const u2 = report.byUser.find((u) => u.userId === 'u2');
    expect(u2?.byCategory.PRODUCT).toBe(750);
    expect(u2?.byCategory.LAB_TEST).toBe(250);

    const unassigned = report.byUser.find((u) => u.userId === '__UNATTRIBUTED__');
    expect(unassigned?.grossCollected).toBe(200);
  });

  it('scopes non-privileged userCollectionReport strictly to actor userId', async () => {
    await service.userCollectionReport(receptionist, {
      period: 'daily',
      userId: 'someone_else',
    });

    expect(prisma.payment.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ createdBy: 'user_rec' }),
      }),
    );
    expect(prisma.refund.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ createdBy: 'user_rec' }),
      }),
    );
  });
});

