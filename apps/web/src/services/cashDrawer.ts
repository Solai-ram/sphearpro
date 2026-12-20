import { fetchApi } from '../lib/api';

export type CashDrawerStatus = 'OPEN' | 'SUBMITTED' | 'VERIFIED' | 'VARIANCE_FLAGGED';

export type MethodTotals = {
  CASH: number;
  UPI: number;
  CARD: number;
  NET_BANKING: number;
  WALLET: number;
  OTHER: number;
};

export type CategoryTotals = {
  OP_VISIT: number;
  THERAPY_PACKAGE: number;
  THERAPY_SESSION: number;
  LAB_TEST: number;
  PRODUCT: number;
  OTHER: number;
};

export type CashDrawerUserRef = {
  id: string;
  name: string;
  email?: string;
  staffType?: string | null;
};

export type CashDrawerPaymentRow = {
  id: string;
  amount: number;
  method: string;
  reference: string | null;
  paidAt: string;
  invoiceId: string;
  invoiceNumber: string;
  patientId: string;
  patientName: string;
  patientNumber: string;
  categories: string[];
};

export type CashDrawerRefundRow = {
  id: string;
  amount: number;
  reason: string | null;
  method: string;
  refundedAt: string;
  invoiceId: string;
  invoiceNumber: string;
  patientName: string;
  patientNumber: string;
};

export type CashDrawerSession = {
  id: string;
  clinicId: string;
  userId: string;
  user: CashDrawerUserRef | null;
  shiftDate: string;
  status: CashDrawerStatus;
  openedAt: string;
  closedAt: string | null;
  openingFloat: number;
  openingNotes: string | null;
  expectedCash: number | null;
  systemCashCollected: number | null;
  systemUpiCollected: number | null;
  systemCardCollected: number | null;
  systemOtherCollected: number | null;
  systemRefundTotal: number | null;
  systemCashRefund: number | null;
  paymentCount: number | null;
  refundCount: number | null;
  countedCash: number | null;
  denominationJson: Record<string, number> | null;
  variance: number | null;
  varianceReason: string | null;
  closingNotes: string | null;
  handedOverToName: string | null;
  submittedAt: string | null;
  verifiedBy: { id: string; name: string } | null;
  verifiedAt: string | null;
  verificationNotes: string | null;
  live?: {
    byMethod: MethodTotals;
    cashCollected: number;
    upiCollected: number;
    cardCollected: number;
    otherCollected: number;
    grossCollected: number;
    refundTotal: number;
    cashRefundTotal: number;
    nonCashRefundTotal: number;
    unlinkedRefundTotal: number;
    netCollected: number;
    expectedCash: number;
    paymentCount: number;
    refundCount: number;
    payments: CashDrawerPaymentRow[];
    refunds: CashDrawerRefundRow[];
  };
};

export type CurrentDrawerResponse = {
  today: string;
  activeSession: CashDrawerSession | null;
  todaySummary: {
    grossCollected: number;
    refundTotal: number;
    cashRefundTotal: number;
    netCollected: number;
    byMethod: MethodTotals;
    paymentCount: number;
    refundCount: number;
  };
  recentSessions: CashDrawerSession[];
  canViewAll: boolean;
  canVerify: boolean;
};

export type CashDrawerListResponse = {
  sessions: CashDrawerSession[];
  summary: {
    totalOpeningFloat: number;
    totalExpectedCash: number;
    totalCountedCash: number;
    netVariance: number;
    openCount: number;
    pendingVerifyCount: number;
    flaggedCount: number;
    verifiedCount: number;
  };
  canViewAll: boolean;
  canVerify: boolean;
};

export type CashDrawerDetailResponse = {
  session: CashDrawerSession;
  totals: NonNullable<CashDrawerSession['live']>;
};

export type UserCollectionRow = {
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
  drawerStatuses: CashDrawerStatus[];
  shiftCount: number;
};

export type UserCollectionReportResponse = {
  period: string;
  from: string;
  to: string;
  startDate: string;
  endDate: string;
  canViewAll: boolean;
  summary: {
    grossCollected: number;
    refunded: number;
    netCollected: number;
    paymentCount: number;
    refundCount: number;
    cashTotal: number;
    upiTotal: number;
    cardTotal: number;
    otherTotal: number;
    totalVariance: number;
    openDrawersCount: number;
    pendingVerifyCount: number;
    cashiersCount: number;
  };
  byMethod: MethodTotals;
  byCategory: CategoryTotals;
  byUser: UserCollectionRow[];
  byDay: {
    date: string;
    grossCollected: number;
    refunded: number;
    netCollected: number;
    count: number;
    byMethod: MethodTotals;
  }[];
  payments: {
    id: string;
    paidAt: string;
    amount: number;
    fullAmount: number;
    method: string;
    reference: string | null;
    status: string;
    cashierId: string;
    cashierName: string;
    invoiceId: string;
    invoiceNumber: string;
    patientId: string;
    patientName: string;
    patientNumber: string;
    categories: string[];
  }[];
  users: CashDrawerUserRef[];
};

export const cashDrawerApi = {
  getCurrent(): Promise<CurrentDrawerResponse> {
    return fetchApi('/billing/cash-drawer/current');
  },

  open(body: { openingFloat: number; openingNotes?: string; shiftDate?: string }): Promise<CashDrawerSession> {
    return fetchApi('/billing/cash-drawer/open', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  submit(
    id: string,
    body: {
      countedCash: number;
      denominations?: Record<string, number>;
      varianceReason?: string;
      closingNotes?: string;
      handedOverToName?: string;
    },
  ): Promise<CashDrawerSession> {
    return fetchApi(`/billing/cash-drawer/${id}/submit`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  verify(
    id: string,
    body: { decision: 'VERIFIED' | 'VARIANCE_FLAGGED'; notes?: string },
  ): Promise<CashDrawerSession> {
    return fetchApi(`/billing/cash-drawer/${id}/verify`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  reopen(id: string, body: { reason?: string }): Promise<CashDrawerSession> {
    return fetchApi(`/billing/cash-drawer/${id}/reopen`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  listSessions(filters?: {
    startDate?: string;
    endDate?: string;
    userId?: string;
    status?: string;
  }): Promise<CashDrawerListResponse> {
    const params = new URLSearchParams();
    if (filters?.startDate) params.append('startDate', filters.startDate);
    if (filters?.endDate) params.append('endDate', filters.endDate);
    if (filters?.userId && filters.userId !== 'ALL') params.append('userId', filters.userId);
    if (filters?.status && filters.status !== 'ALL') params.append('status', filters.status);
    const qs = params.toString();
    return fetchApi(`/billing/cash-drawer/sessions${qs ? `?${qs}` : ''}`);
  },

  getSession(id: string): Promise<CashDrawerDetailResponse> {
    return fetchApi(`/billing/cash-drawer/sessions/${id}`);
  },

  userCollectionReport(filters?: {
    period?: string;
    startDate?: string;
    endDate?: string;
    userId?: string;
    method?: string;
    billableType?: string;
  }): Promise<UserCollectionReportResponse> {
    const params = new URLSearchParams();
    if (filters?.period) params.append('period', filters.period);
    if (filters?.startDate) params.append('startDate', filters.startDate);
    if (filters?.endDate) params.append('endDate', filters.endDate);
    if (filters?.userId && filters.userId !== 'ALL') params.append('userId', filters.userId);
    if (filters?.method && filters.method !== 'ALL') params.append('method', filters.method);
    if (filters?.billableType && filters.billableType !== 'ALL') params.append('billableType', filters.billableType);
    return fetchApi(`/billing/reports/user-collection?${params.toString()}`);
  },
};

