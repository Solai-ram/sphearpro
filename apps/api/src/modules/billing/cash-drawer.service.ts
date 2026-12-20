import {
  Injectable,
  Inject,
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { resolveRange } from '../dashboard/dashboard.service';

export type CashDrawerStatus = 'OPEN' | 'SUBMITTED' | 'VERIFIED' | 'VARIANCE_FLAGGED';

export interface CashDrawerActor {
  sub: string;
  clinicId: string;
  roles?: string[];
  permissions?: string[];
}

export interface MethodTotals {
  CASH: number;
  UPI: number;
  CARD: number;
  NET_BANKING: number;
  WALLET: number;
  OTHER: number;
}

export interface CategoryTotals {
  OP_VISIT: number;
  THERAPY_PACKAGE: number;
  THERAPY_SESSION: number;
  LAB_TEST: number;
  PRODUCT: number;
  OTHER: number;
}

const VALID_METHODS = ['CASH', 'UPI', 'CARD', 'NET_BANKING', 'WALLET', 'OTHER'] as const;
const VALID_CATEGORIES = ['OP_VISIT', 'THERAPY_PACKAGE', 'THERAPY_SESSION', 'LAB_TEST', 'PRODUCT', 'OTHER'] as const;
const DENOM_KEYS = ['500', '200', '100', '50', '20', '10', '5', '2', '1', 'coins'] as const;

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function num(value: unknown): number {
  return roundMoney(Number(value || 0));
}

function emptyMethods(): MethodTotals {
  return { CASH: 0, UPI: 0, CARD: 0, NET_BANKING: 0, WALLET: 0, OTHER: 0 };
}

function emptyCategories(): CategoryTotals {
  return { OP_VISIT: 0, THERAPY_PACKAGE: 0, THERAPY_SESSION: 0, LAB_TEST: 0, PRODUCT: 0, OTHER: 0 };
}

function localYmd(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function startOfLocalDay(ymd: string): Date {
  const d = new Date(`${ymd}T00:00:00`);
  if (Number.isNaN(d.getTime())) {
    throw new BadRequestException('Invalid date format. Expected YYYY-MM-DD');
  }
  d.setHours(0, 0, 0, 0);
  return d;
}

function endOfLocalDay(ymd: string): Date {
  const d = new Date(`${ymd}T00:00:00`);
  if (Number.isNaN(d.getTime())) {
    throw new BadRequestException('Invalid date format. Expected YYYY-MM-DD');
  }
  d.setHours(23, 59, 59, 999);
  return d;
}

function sanitizeDenominations(raw?: Record<string, unknown>): Record<string, number> | null {
  if (!raw || typeof raw !== 'object') return null;
  const clean: Record<string, number> = {};
  for (const key of DENOM_KEYS) {
    const val = Number(raw[key] ?? 0);
    if (!Number.isFinite(val) || val < 0) {
      throw new BadRequestException(`Invalid denomination value for ${key}`);
    }
    clean[key] = key === 'coins' ? roundMoney(val) : Math.floor(val);
  }
  return clean;
}

export function isAdminActor(actor: CashDrawerActor): boolean {
  return (actor.roles || []).includes('ADMIN');
}

export function canViewAllCashiers(actor: CashDrawerActor): boolean {
  const roles = actor.roles || [];
  const perms = actor.permissions || [];
  return roles.includes('ADMIN') || roles.includes('BILLING') || perms.includes('reports.view');
}

@Injectable()
export class CashDrawerService {
  constructor(
    @Inject('PRISMA_CLIENT') private prisma: any,
    private auditService: AuditService,
  ) {}

  private async computeWindowTotals(params: {
    clinicId: string;
    userId: string;
    from: Date;
    to: Date;
  }) {
    const [payments, refunds] = await Promise.all([
      this.prisma.payment.findMany({
        where: {
          clinicId: params.clinicId,
          createdBy: params.userId,
          status: 'SUCCESS',
          paidAt: { gte: params.from, lte: params.to },
        },
        orderBy: { paidAt: 'desc' },
        include: {
          patient: { select: { id: true, name: true, patientNumber: true } },
          invoice: {
            select: {
              id: true,
              invoiceNumber: true,
              items: { select: { billableType: true, lineTotal: true } },
            },
          },
        },
      }),
      this.prisma.refund.findMany({
        where: {
          invoice: { clinicId: params.clinicId },
          createdBy: params.userId,
          status: 'PROCESSED',
          refundedAt: { gte: params.from, lte: params.to },
        },
        orderBy: { refundedAt: 'desc' },
        include: {
          invoice: {
            select: {
              id: true,
              invoiceNumber: true,
              patient: { select: { id: true, name: true, patientNumber: true } },
            },
          },
          payment: { select: { id: true, method: true } },
        },
      }),
    ]);

    const byMethod = emptyMethods();
    let grossCollected = 0;
    for (const p of payments) {
      const amount = num(p.amount);
      grossCollected = roundMoney(grossCollected + amount);
      const methodKey = (VALID_METHODS as readonly string[]).includes(p.method) ? p.method : 'OTHER';
      byMethod[methodKey as keyof MethodTotals] = roundMoney(byMethod[methodKey as keyof MethodTotals] + amount);
    }

    let refundTotal = 0;
    let cashRefundTotal = 0;
    let nonCashRefundTotal = 0;
    let unlinkedRefundTotal = 0;
    for (const r of refunds) {
      const amount = num(r.amount);
      refundTotal = roundMoney(refundTotal + amount);
      const method = r.payment?.method || null;
      if (!method) {
        unlinkedRefundTotal = roundMoney(unlinkedRefundTotal + amount);
        cashRefundTotal = roundMoney(cashRefundTotal + amount);
      } else if (method === 'CASH') {
        cashRefundTotal = roundMoney(cashRefundTotal + amount);
      } else {
        nonCashRefundTotal = roundMoney(nonCashRefundTotal + amount);
      }
    }

    const otherCollected = roundMoney(byMethod.NET_BANKING + byMethod.WALLET + byMethod.OTHER);
    const netCollected = roundMoney(grossCollected - refundTotal);

    return {
      byMethod,
      cashCollected: byMethod.CASH,
      upiCollected: byMethod.UPI,
      cardCollected: byMethod.CARD,
      otherCollected,
      grossCollected,
      refundTotal,
      cashRefundTotal,
      nonCashRefundTotal,
      unlinkedRefundTotal,
      netCollected,
      paymentCount: payments.length,
      refundCount: refunds.length,
      payments: payments.map((p: any) => ({
        id: p.id,
        amount: num(p.amount),
        method: p.method,
        reference: p.reference || null,
        paidAt: p.paidAt,
        invoiceId: p.invoiceId,
        invoiceNumber: p.invoice?.invoiceNumber || '—',
        patientId: p.patient?.id || p.patientId,
        patientName: p.patient?.name || '—',
        patientNumber: p.patient?.patientNumber || '—',
        categories: Array.from(new Set((p.invoice?.items || []).map((i: any) => i.billableType))),
      })),
      refunds: refunds.map((r: any) => ({
        id: r.id,
        amount: num(r.amount),
        reason: r.reason || null,
        method: r.payment?.method || 'CASH_UNLINKED',
        refundedAt: r.refundedAt,
        invoiceId: r.invoiceId,
        invoiceNumber: r.invoice?.invoiceNumber || '—',
        patientName: r.invoice?.patient?.name || '—',
        patientNumber: r.invoice?.patient?.patientNumber || '—',
      })),
    };
  }

  private formatSessionRow(session: any) {
    return {
      id: session.id,
      clinicId: session.clinicId,
      userId: session.userId,
      user: session.user || null,
      shiftDate: session.shiftDate,
      status: session.status as CashDrawerStatus,
      openedAt: session.openedAt,
      closedAt: session.closedAt,
      openingFloat: num(session.openingFloat),
      openingNotes: session.openingNotes || null,
      expectedCash: session.expectedCash == null ? null : num(session.expectedCash),
      systemCashCollected: session.systemCashCollected == null ? null : num(session.systemCashCollected),
      systemUpiCollected: session.systemUpiCollected == null ? null : num(session.systemUpiCollected),
      systemCardCollected: session.systemCardCollected == null ? null : num(session.systemCardCollected),
      systemOtherCollected: session.systemOtherCollected == null ? null : num(session.systemOtherCollected),
      systemRefundTotal: session.systemRefundTotal == null ? null : num(session.systemRefundTotal),
      systemCashRefund: session.systemCashRefund == null ? null : num(session.systemCashRefund),
      paymentCount: session.paymentCount ?? null,
      refundCount: session.refundCount ?? null,
      countedCash: session.countedCash == null ? null : num(session.countedCash),
      denominationJson: session.denominationJson || null,
      variance: session.variance == null ? null : num(session.variance),
      varianceReason: session.varianceReason || null,
      closingNotes: session.closingNotes || null,
      handedOverToName: session.handedOverToName || null,
      submittedAt: session.submittedAt,
      verifiedBy: session.verifiedBy || null,
      verifiedAt: session.verifiedAt,
      verificationNotes: session.verificationNotes || null,
      createdAt: session.createdAt,
      updatedAt: session.updatedAt,
    };
  }

  async getCurrentDrawer(actor: CashDrawerActor) {
    const today = localYmd();
    const [openSession, recentSessions, todayStats] = await Promise.all([
      this.prisma.cashDrawerSession.findFirst({
        where: { clinicId: actor.clinicId, userId: actor.sub, status: 'OPEN' },
        orderBy: { openedAt: 'desc' },
        include: {
          user: { select: { id: true, name: true, email: true, staffType: true } },
          verifiedBy: { select: { id: true, name: true } },
        },
      }),
      this.prisma.cashDrawerSession.findMany({
        where: { clinicId: actor.clinicId, userId: actor.sub },
        orderBy: { openedAt: 'desc' },
        take: 15,
        include: {
          user: { select: { id: true, name: true, email: true, staffType: true } },
          verifiedBy: { select: { id: true, name: true } },
        },
      }),
      this.computeWindowTotals({
        clinicId: actor.clinicId,
        userId: actor.sub,
        from: startOfLocalDay(today),
        to: endOfLocalDay(today),
      }),
    ]);

    let active: any = null;
    if (openSession) {
      const live = await this.computeWindowTotals({
        clinicId: actor.clinicId,
        userId: actor.sub,
        from: openSession.openedAt,
        to: new Date(),
      });
      const expectedCash = roundMoney(num(openSession.openingFloat) + live.cashCollected - live.cashRefundTotal);
      active = {
        ...this.formatSessionRow(openSession),
        live: {
          ...live,
          expectedCash,
        },
      };
    }

    return {
      today,
      activeSession: active,
      todaySummary: {
        grossCollected: todayStats.grossCollected,
        refundTotal: todayStats.refundTotal,
        cashRefundTotal: todayStats.cashRefundTotal,
        netCollected: todayStats.netCollected,
        byMethod: todayStats.byMethod,
        paymentCount: todayStats.paymentCount,
        refundCount: todayStats.refundCount,
      },
      recentSessions: recentSessions.map((s: any) => this.formatSessionRow(s)),
      canViewAll: canViewAllCashiers(actor),
      canVerify: isAdminActor(actor),
    };
  }

  async openDrawer(
    actor: CashDrawerActor,
    body: { openingFloat?: number; openingNotes?: string; shiftDate?: string },
  ) {
    const openingFloat = roundMoney(Number(body.openingFloat ?? 0));
    if (!Number.isFinite(openingFloat) || openingFloat < 0) {
      throw new BadRequestException('Opening float cannot be negative');
    }

    const shiftDate = body.shiftDate?.trim() || localYmd();
    startOfLocalDay(shiftDate); // validate YYYY-MM-DD

    const existingOpen = await this.prisma.cashDrawerSession.findFirst({
      where: { clinicId: actor.clinicId, userId: actor.sub, status: 'OPEN' },
      select: { id: true, openedAt: true, shiftDate: true },
    });
    if (existingOpen) {
      throw new ConflictException(
        `You already have an open shift (${existingOpen.shiftDate}). Submit it before opening a new drawer.`,
      );
    }

    const session = await this.prisma.cashDrawerSession.create({
      data: {
        clinicId: actor.clinicId,
        userId: actor.sub,
        shiftDate,
        status: 'OPEN',
        openingFloat,
        openingNotes: body.openingNotes?.trim() || null,
      },
      include: {
        user: { select: { id: true, name: true, email: true, staffType: true } },
      },
    });

    await this.auditService.log({
      clinicId: actor.clinicId,
      actorId: actor.sub,
      actorType: 'user',
      action: 'CASH_DRAWER_OPENED',
      entityType: 'CashDrawerSession',
      entityId: session.id,
      result: 'SUCCESS',
      metadata: { shiftDate, openingFloat },
    });

    return this.formatSessionRow(session);
  }

  async submitDrawer(
    actor: CashDrawerActor,
    sessionId: string,
    body: {
      countedCash: number;
      denominations?: Record<string, unknown>;
      varianceReason?: string;
      closingNotes?: string;
      handedOverToName?: string;
    },
  ) {
    const countedCash = roundMoney(Number(body.countedCash));
    if (!Number.isFinite(countedCash) || countedCash < 0) {
      throw new BadRequestException('Counted cash must be a non-negative amount');
    }
    const cleanDenoms = sanitizeDenominations(body.denominations);

    const existing = await this.prisma.cashDrawerSession.findFirst({
      where: { id: sessionId, clinicId: actor.clinicId },
    });
    if (!existing) throw new NotFoundException('Cash drawer session not found');

    if (existing.userId !== actor.sub && !isAdminActor(actor)) {
      throw new ForbiddenException('You can only submit your own cash drawer shift');
    }
    if (existing.status !== 'OPEN') {
      throw new ConflictException('This shift handover has already been submitted');
    }

    const closedAt = new Date();
    const totals = await this.computeWindowTotals({
      clinicId: actor.clinicId,
      userId: existing.userId,
      from: existing.openedAt,
      to: closedAt,
    });

    const expectedCash = roundMoney(num(existing.openingFloat) + totals.cashCollected - totals.cashRefundTotal);
    const variance = roundMoney(countedCash - expectedCash);

    if (Math.abs(variance) >= 0.01 && !body.varianceReason?.trim()) {
      throw new BadRequestException(
        `Variance of ₹${variance.toFixed(2)} detected. Please provide a variance reason before submitting.`,
      );
    }

    const updated = await this.prisma.$transaction(async (tx: any) => {
      const res = await tx.cashDrawerSession.updateMany({
        where: { id: existing.id, clinicId: actor.clinicId, status: 'OPEN' },
        data: {
          status: 'SUBMITTED',
          closedAt,
          expectedCash,
          systemCashCollected: totals.cashCollected,
          systemUpiCollected: totals.upiCollected,
          systemCardCollected: totals.cardCollected,
          systemOtherCollected: totals.otherCollected,
          systemRefundTotal: totals.refundTotal,
          systemCashRefund: totals.cashRefundTotal,
          paymentCount: totals.paymentCount,
          refundCount: totals.refundCount,
          countedCash,
          denominationJson: cleanDenoms ?? Prisma.JsonNull,
          variance,
          varianceReason: body.varianceReason?.trim() || null,
          closingNotes: body.closingNotes?.trim() || null,
          handedOverToName: body.handedOverToName?.trim() || null,
          submittedAt: closedAt,
        },
      });
      if (res.count === 0) {
        throw new ConflictException('This shift handover has already been submitted');
      }
      return tx.cashDrawerSession.findUnique({
        where: { id: existing.id },
        include: {
          user: { select: { id: true, name: true, email: true, staffType: true } },
          verifiedBy: { select: { id: true, name: true } },
        },
      });
    });

    await this.auditService.log({
      clinicId: actor.clinicId,
      actorId: actor.sub,
      actorType: 'user',
      action: 'CASH_DRAWER_SUBMITTED',
      entityType: 'CashDrawerSession',
      entityId: existing.id,
      result: 'SUCCESS',
      metadata: {
        shiftDate: existing.shiftDate,
        expectedCash,
        countedCash,
        variance,
        varianceReason: body.varianceReason?.trim() || null,
      },
    });

    return this.formatSessionRow(updated);
  }

  async verifyDrawer(
    actor: CashDrawerActor,
    sessionId: string,
    body: { decision: 'VERIFIED' | 'VARIANCE_FLAGGED'; notes?: string },
  ) {
    if (!isAdminActor(actor)) {
      throw new ForbiddenException('Only clinic Admin can verify or flag cash drawer handovers');
    }
    if (body.decision !== 'VERIFIED' && body.decision !== 'VARIANCE_FLAGGED') {
      throw new BadRequestException('Decision must be VERIFIED or VARIANCE_FLAGGED');
    }

    const existing = await this.prisma.cashDrawerSession.findFirst({
      where: { id: sessionId, clinicId: actor.clinicId },
    });
    if (!existing) throw new NotFoundException('Cash drawer session not found');
    if (existing.status === 'OPEN') {
      throw new BadRequestException('Cannot verify an open drawer. Submit the shift handover first.');
    }

    const updated = await this.prisma.cashDrawerSession.update({
      where: { id: existing.id },
      data: {
        status: body.decision,
        verifiedById: actor.sub,
        verifiedAt: new Date(),
        verificationNotes: body.notes?.trim() || null,
      },
      include: {
        user: { select: { id: true, name: true, email: true, staffType: true } },
        verifiedBy: { select: { id: true, name: true } },
      },
    });

    await this.auditService.log({
      clinicId: actor.clinicId,
      actorId: actor.sub,
      actorType: 'user',
      action: body.decision === 'VERIFIED' ? 'CASH_DRAWER_VERIFIED' : 'CASH_DRAWER_VARIANCE_FLAGGED',
      entityType: 'CashDrawerSession',
      entityId: existing.id,
      result: 'SUCCESS',
      metadata: { notes: body.notes?.trim() || null, variance: num(existing.variance) },
    });

    return this.formatSessionRow(updated);
  }

  async reopenDrawer(actor: CashDrawerActor, sessionId: string, body: { reason?: string }) {
    if (!isAdminActor(actor)) {
      throw new ForbiddenException('Only clinic Admin can reopen a submitted cash drawer');
    }
    const existing = await this.prisma.cashDrawerSession.findFirst({
      where: { id: sessionId, clinicId: actor.clinicId },
    });
    if (!existing) throw new NotFoundException('Cash drawer session not found');
    if (existing.status === 'OPEN') {
      throw new BadRequestException('Cash drawer is already open');
    }

    const anotherOpen = await this.prisma.cashDrawerSession.findFirst({
      where: {
        clinicId: actor.clinicId,
        userId: existing.userId,
        status: 'OPEN',
        id: { not: existing.id },
      },
      select: { id: true },
    });
    if (anotherOpen) {
      throw new ConflictException('This user already has another open cash drawer session');
    }

    const updated = await this.prisma.cashDrawerSession.update({
      where: { id: existing.id },
      data: {
        status: 'OPEN',
        closedAt: null,
        submittedAt: null,
        verifiedById: null,
        verifiedAt: null,
        verificationNotes: body.reason?.trim() || 'Reopened by Admin',
      },
      include: {
        user: { select: { id: true, name: true, email: true, staffType: true } },
        verifiedBy: { select: { id: true, name: true } },
      },
    });

    await this.auditService.log({
      clinicId: actor.clinicId,
      actorId: actor.sub,
      actorType: 'user',
      action: 'CASH_DRAWER_REOPENED',
      entityType: 'CashDrawerSession',
      entityId: existing.id,
      result: 'SUCCESS',
      metadata: { reason: body.reason?.trim() || null },
    });

    return this.formatSessionRow(updated);
  }

  async listSessions(
    actor: CashDrawerActor,
    params: { startDate?: string; endDate?: string; userId?: string; status?: string },
  ) {
    const canSeeAll = canViewAllCashiers(actor);
    const where: Prisma.CashDrawerSessionWhereInput = { clinicId: actor.clinicId };

    if (!canSeeAll) {
      where.userId = actor.sub;
    } else if (params.userId && params.userId !== 'ALL') {
      where.userId = params.userId;
    }

    if (params.status && params.status !== 'ALL') {
      where.status = params.status as CashDrawerStatus;
    }

    if (params.startDate || params.endDate) {
      where.shiftDate = {
        ...(params.startDate ? { gte: params.startDate } : {}),
        ...(params.endDate ? { lte: params.endDate } : {}),
      };
    }

    const rows = await this.prisma.cashDrawerSession.findMany({
      where,
      orderBy: [{ shiftDate: 'desc' }, { openedAt: 'desc' }],
      include: {
        user: { select: { id: true, name: true, email: true, staffType: true } },
        verifiedBy: { select: { id: true, name: true } },
      },
      take: 200,
    });

    // For OPEN sessions, attach live expectedCash so admin monitoring sees real-time drawer totals
    const sessions = await Promise.all(
      rows.map(async (row: any) => {
        const formatted = this.formatSessionRow(row);
        if (row.status === 'OPEN') {
          const live = await this.computeWindowTotals({
            clinicId: actor.clinicId,
            userId: row.userId,
            from: row.openedAt,
            to: new Date(),
          });
          return {
            ...formatted,
            systemCashCollected: live.cashCollected,
            systemUpiCollected: live.upiCollected,
            systemCardCollected: live.cardCollected,
            systemOtherCollected: live.otherCollected,
            systemRefundTotal: live.refundTotal,
            systemCashRefund: live.cashRefundTotal,
            paymentCount: live.paymentCount,
            refundCount: live.refundCount,
            expectedCash: roundMoney(num(row.openingFloat) + live.cashCollected - live.cashRefundTotal),
          };
        }
        return formatted;
      }),
    );

    const summary = sessions.reduce(
      (acc, s) => {
        acc.totalOpeningFloat = roundMoney(acc.totalOpeningFloat + num(s.openingFloat));
        acc.totalExpectedCash = roundMoney(acc.totalExpectedCash + num(s.expectedCash));
        if (s.countedCash != null) acc.totalCountedCash = roundMoney(acc.totalCountedCash + num(s.countedCash));
        if (s.variance != null) acc.netVariance = roundMoney(acc.netVariance + num(s.variance));
        if (s.status === 'OPEN') acc.openCount += 1;
        if (s.status === 'SUBMITTED') acc.pendingVerifyCount += 1;
        if (s.status === 'VARIANCE_FLAGGED') acc.flaggedCount += 1;
        if (s.status === 'VERIFIED') acc.verifiedCount += 1;
        return acc;
      },
      {
        totalOpeningFloat: 0,
        totalExpectedCash: 0,
        totalCountedCash: 0,
        netVariance: 0,
        openCount: 0,
        pendingVerifyCount: 0,
        flaggedCount: 0,
        verifiedCount: 0,
      },
    );

    return { sessions, summary, canViewAll: canSeeAll, canVerify: isAdminActor(actor) };
  }

  async getSessionDetail(actor: CashDrawerActor, sessionId: string) {
    const session = await this.prisma.cashDrawerSession.findFirst({
      where: { id: sessionId, clinicId: actor.clinicId },
      include: {
        user: { select: { id: true, name: true, email: true, staffType: true } },
        verifiedBy: { select: { id: true, name: true } },
      },
    });
    if (!session) throw new NotFoundException('Cash drawer session not found');

    if (session.userId !== actor.sub && !canViewAllCashiers(actor)) {
      throw new ForbiddenException('You do not have permission to view this cash drawer session');
    }

    const windowEnd = session.closedAt || new Date();
    const totals = await this.computeWindowTotals({
      clinicId: actor.clinicId,
      userId: session.userId,
      from: session.openedAt,
      to: windowEnd,
    });

    const formatted = this.formatSessionRow(session);
    const expectedCash =
      session.status === 'OPEN'
        ? roundMoney(num(session.openingFloat) + totals.cashCollected - totals.cashRefundTotal)
        : num(session.expectedCash);

    return {
      session: {
        ...formatted,
        expectedCash,
      },
      totals,
    };
  }

  async userCollectionReport(
    actor: CashDrawerActor,
    params: {
      period?: string;
      startDate?: string;
      endDate?: string;
      userId?: string;
      method?: string;
      billableType?: string;
    },
  ) {
    const canSeeAll = canViewAllCashiers(actor);
    const range = resolveRange(params.period || 'daily', params.startDate, params.endDate);
    const startYmd = localYmd(range.from);
    const endYmd = localYmd(range.to);

    const paymentWhere: Prisma.PaymentWhereInput = {
      clinicId: actor.clinicId,
      status: 'SUCCESS',
      paidAt: { gte: range.from, lte: range.to },
    };

    const refundWhere: Prisma.RefundWhereInput = {
      invoice: { clinicId: actor.clinicId },
      status: 'PROCESSED',
      refundedAt: { gte: range.from, lte: range.to },
    };

    const drawerWhere: Prisma.CashDrawerSessionWhereInput = {
      clinicId: actor.clinicId,
      shiftDate: { gte: startYmd, lte: endYmd },
    };

    if (!canSeeAll) {
      paymentWhere.createdBy = actor.sub;
      refundWhere.createdBy = actor.sub;
      drawerWhere.userId = actor.sub;
    } else if (params.userId && params.userId !== 'ALL') {
      if (params.userId === '__UNATTRIBUTED__') {
        paymentWhere.createdBy = null;
        refundWhere.createdBy = null;
        drawerWhere.userId = '__NONE__';
      } else {
        paymentWhere.createdBy = params.userId;
        refundWhere.createdBy = params.userId;
        drawerWhere.userId = params.userId;
      }
    }

    if (params.method && params.method !== 'ALL') {
      paymentWhere.method = params.method as any;
    }

    const [payments, refunds, drawers, clinicUsers] = await Promise.all([
      this.prisma.payment.findMany({
        where: paymentWhere,
        orderBy: { paidAt: 'desc' },
        include: {
          patient: { select: { id: true, name: true, patientNumber: true } },
          invoice: {
            select: {
              id: true,
              invoiceNumber: true,
              items: { select: { billableType: true, lineTotal: true } },
            },
          },
        },
      }),
      this.prisma.refund.findMany({
        where: refundWhere,
        orderBy: { refundedAt: 'desc' },
        include: {
          invoice: {
            select: {
              id: true,
              invoiceNumber: true,
              patient: { select: { id: true, name: true, patientNumber: true } },
            },
          },
          payment: { select: { id: true, method: true } },
        },
      }),
      this.prisma.cashDrawerSession.findMany({
        where: drawerWhere,
        orderBy: { openedAt: 'desc' },
      }),
      this.prisma.user.findMany({
        where: { clinicId: actor.clinicId, isSystemSupport: false },
        select: { id: true, name: true, email: true, staffType: true },
        orderBy: { name: 'asc' },
      }),
    ]);

    const userMap = new Map<string, { id: string; name: string; email: string; staffType: string | null }>();
    for (const u of clinicUsers) userMap.set(u.id, u);

    // Optional billableType filter (proportionally slice if invoice mixes categories)
    const activeBillableFilter =
      params.billableType && params.billableType !== 'ALL' ? params.billableType : null;

    type UserBucket = {
      userId: string;
      userName: string;
      email: string;
      staffType: string | null;
      paymentCount: number;
      refundCount: number;
      byMethod: MethodTotals;
      byCategory: CategoryTotals;
      grossCollected: number;
      refunded: number;
      cashRefunded: number;
      netCollected: number;
      openingFloat: number;
      countedCash: number | null;
      expectedCash: number | null;
      variance: number | null;
      drawerStatuses: string[];
      shiftCount: number;
    };

    const buckets = new Map<string, UserBucket>();
    const ensureBucket = (rawUserId: string | null): UserBucket => {
      const uid = rawUserId || '__UNATTRIBUTED__';
      const existing = buckets.get(uid);
      if (existing) return existing;
      const meta = rawUserId ? userMap.get(rawUserId) : null;
      const created: UserBucket = {
        userId: uid,
        userName: meta?.name || (rawUserId ? `User (${rawUserId.slice(-6)})` : 'System / Unassigned'),
        email: meta?.email || '',
        staffType: meta?.staffType || null,
        paymentCount: 0,
        refundCount: 0,
        byMethod: emptyMethods(),
        byCategory: emptyCategories(),
        grossCollected: 0,
        refunded: 0,
        cashRefunded: 0,
        netCollected: 0,
        openingFloat: 0,
        countedCash: null,
        expectedCash: null,
        variance: null,
        drawerStatuses: [],
        shiftCount: 0,
      };
      buckets.set(uid, created);
      return created;
    };

    const byMethodTotals = emptyMethods();
    const byCategoryTotals = emptyCategories();
    const byDayMap = new Map<
      string,
      { date: string; grossCollected: number; refunded: number; netCollected: number; count: number; byMethod: MethodTotals }
    >();

    const itemizedPayments: any[] = [];
    let grandGross = 0;

    for (const p of payments) {
      const amount = num(p.amount);
      const items: { billableType: string; lineTotal: any }[] = p.invoice?.items || [];
      const itemsSum = items.reduce((s, it) => s + Math.max(0, num(it.lineTotal)), 0);

      // Compute proportional category shares so sum(categories) === payment.amount
      const categoryShares = new Map<string, number>();
      if (items.length === 0 || itemsSum <= 0) {
        categoryShares.set('OTHER', amount);
      } else {
        for (const it of items) {
          const cat = (VALID_CATEGORIES as readonly string[]).includes(it.billableType) ? it.billableType : 'OTHER';
          categoryShares.set(cat, (categoryShares.get(cat) || 0) + Math.max(0, num(it.lineTotal)));
        }
        let assigned = 0;
        const entries = [...categoryShares.entries()];
        entries.forEach(([cat, rawVal], idx) => {
          const share =
            idx === entries.length - 1
              ? roundMoney(amount - assigned)
              : roundMoney((amount * rawVal) / itemsSum);
          categoryShares.set(cat, share);
          assigned = roundMoney(assigned + share);
        });
      }

      const effectiveAmount = activeBillableFilter
        ? roundMoney(categoryShares.get(activeBillableFilter) || 0)
        : amount;

      if (activeBillableFilter && effectiveAmount <= 0) continue;

      const bucket = ensureBucket(p.createdBy || null);
      bucket.paymentCount += 1;
      bucket.grossCollected = roundMoney(bucket.grossCollected + effectiveAmount);
      grandGross = roundMoney(grandGross + effectiveAmount);

      const methodKey = ((VALID_METHODS as readonly string[]).includes(p.method) ? p.method : 'OTHER') as keyof MethodTotals;
      bucket.byMethod[methodKey] = roundMoney(bucket.byMethod[methodKey] + effectiveAmount);
      byMethodTotals[methodKey] = roundMoney(byMethodTotals[methodKey] + effectiveAmount);

      if (activeBillableFilter) {
        const catKey = activeBillableFilter as keyof CategoryTotals;
        bucket.byCategory[catKey] = roundMoney(bucket.byCategory[catKey] + effectiveAmount);
        byCategoryTotals[catKey] = roundMoney(byCategoryTotals[catKey] + effectiveAmount);
      } else {
        for (const [cat, share] of categoryShares.entries()) {
          const catKey = cat as keyof CategoryTotals;
          bucket.byCategory[catKey] = roundMoney(bucket.byCategory[catKey] + share);
          byCategoryTotals[catKey] = roundMoney(byCategoryTotals[catKey] + share);
        }
      }

      const dateKey = localYmd(new Date(p.paidAt));
      const dayRow = byDayMap.get(dateKey) || {
        date: dateKey,
        grossCollected: 0,
        refunded: 0,
        netCollected: 0,
        count: 0,
        byMethod: emptyMethods(),
      };
      dayRow.grossCollected = roundMoney(dayRow.grossCollected + effectiveAmount);
      dayRow.count += 1;
      dayRow.byMethod[methodKey] = roundMoney(dayRow.byMethod[methodKey] + effectiveAmount);
      byDayMap.set(dateKey, dayRow);

      if (itemizedPayments.length < 500) {
        itemizedPayments.push({
          id: p.id,
          paidAt: p.paidAt,
          amount: effectiveAmount,
          fullAmount: amount,
          method: p.method,
          reference: p.reference || null,
          status: p.status,
          cashierId: p.createdBy || '__UNATTRIBUTED__',
          cashierName: bucket.userName,
          invoiceId: p.invoiceId,
          invoiceNumber: p.invoice?.invoiceNumber || '—',
          patientId: p.patient?.id || p.patientId,
          patientName: p.patient?.name || '—',
          patientNumber: p.patient?.patientNumber || '—',
          categories: [...categoryShares.keys()],
        });
      }
    }

    // Apply refunds (skip when filtering strictly by non-cash method that doesn't match refund's linked payment)
    let grandRefunded = 0;
    for (const r of refunds) {
      if (activeBillableFilter) continue; // refunds aren't line-item categorized
      const refMethod = r.payment?.method || 'CASH';
      if (params.method && params.method !== 'ALL' && refMethod !== params.method) continue;

      const amount = num(r.amount);
      const bucket = ensureBucket(r.createdBy || null);
      bucket.refundCount += 1;
      bucket.refunded = roundMoney(bucket.refunded + amount);
      if (!r.payment?.method || r.payment.method === 'CASH') {
        bucket.cashRefunded = roundMoney(bucket.cashRefunded + amount);
      }
      grandRefunded = roundMoney(grandRefunded + amount);

      const dateKey = localYmd(new Date(r.refundedAt));
      const dayRow = byDayMap.get(dateKey) || {
        date: dateKey,
        grossCollected: 0,
        refunded: 0,
        netCollected: 0,
        count: 0,
        byMethod: emptyMethods(),
      };
      dayRow.refunded = roundMoney(dayRow.refunded + amount);
      byDayMap.set(dateKey, dayRow);
    }

    // Merge cash drawer session stats into each user's row
    let openDrawersCount = 0;
    let pendingVerifyCount = 0;
    let totalVariance = 0;
    for (const d of drawers) {
      const bucket = ensureBucket(d.userId);
      bucket.shiftCount += 1;
      bucket.openingFloat = roundMoney(bucket.openingFloat + num(d.openingFloat));
      if (!bucket.drawerStatuses.includes(d.status)) bucket.drawerStatuses.push(d.status);
      if (d.countedCash != null) {
        bucket.countedCash = roundMoney((bucket.countedCash || 0) + num(d.countedCash));
      }
      if (d.expectedCash != null) {
        bucket.expectedCash = roundMoney((bucket.expectedCash || 0) + num(d.expectedCash));
      }
      if (d.variance != null) {
        bucket.variance = roundMoney((bucket.variance || 0) + num(d.variance));
        totalVariance = roundMoney(totalVariance + num(d.variance));
      }
      if (d.status === 'OPEN') openDrawersCount += 1;
      if (d.status === 'SUBMITTED') pendingVerifyCount += 1;
    }

    const byUser = [...buckets.values()]
      .map((b) => ({
        ...b,
        netCollected: roundMoney(b.grossCollected - b.refunded),
      }))
      .sort((a, b) => b.netCollected - a.netCollected || a.userName.localeCompare(b.userName));

    const byDay = [...byDayMap.values()]
      .map((d) => ({
        ...d,
        netCollected: roundMoney(d.grossCollected - d.refunded),
      }))
      .sort((a, b) => a.date.localeCompare(b.date));

    return {
      period: range.period,
      from: range.from,
      to: range.to,
      startDate: startYmd,
      endDate: endYmd,
      canViewAll: canSeeAll,
      summary: {
        grossCollected: grandGross,
        refunded: grandRefunded,
        netCollected: roundMoney(grandGross - grandRefunded),
        paymentCount: byUser.reduce((s, u) => s + u.paymentCount, 0),
        refundCount: byUser.reduce((s, u) => s + u.refundCount, 0),
        cashTotal: byMethodTotals.CASH,
        upiTotal: byMethodTotals.UPI,
        cardTotal: byMethodTotals.CARD,
        otherTotal: roundMoney(byMethodTotals.NET_BANKING + byMethodTotals.WALLET + byMethodTotals.OTHER),
        totalVariance,
        openDrawersCount,
        pendingVerifyCount,
        cashiersCount: byUser.length,
      },
      byMethod: byMethodTotals,
      byCategory: byCategoryTotals,
      byUser,
      byDay,
      payments: itemizedPayments,
      users: canSeeAll ? clinicUsers : clinicUsers.filter((u: any) => u.id === actor.sub),
    };
  }
}
