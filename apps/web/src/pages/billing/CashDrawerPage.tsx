import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  Banknote,
  BarChart2,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  Lock,
  Printer,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  cashDrawerApi,
  type CashDrawerListResponse,
  type CashDrawerSession,
  type CashDrawerStatus,
  type CurrentDrawerResponse,
} from '../../services/cashDrawer';
import { CardSkeleton, PageHeader, Tabs } from '../../components/ui';

const NOTE_DENOMS = [500, 200, 100, 50, 20, 10, 5, 2, 1] as const;

function money(value?: number | string | null) {
  return `₹${Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function fmtDateTime(val?: string | null) {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function toIsoDate(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const STATUS_BADGE: Record<CashDrawerStatus, { label: string; cls: string }> = {
  OPEN: { label: 'Open', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  SUBMITTED: { label: 'Pending Review', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  VERIFIED: { label: 'Verified', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  VARIANCE_FLAGGED: { label: 'Variance Flagged', cls: 'bg-red-50 text-red-700 border-red-200' },
};

export function CashDrawerPage() {
  const today = toIsoDate();
  const [tab, setTab] = useState<'my' | 'team'>('my');

  const [current, setCurrent] = useState<CurrentDrawerResponse | null>(null);
  const [team, setTeam] = useState<CashDrawerListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [teamLoading, setTeamLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Open shift form
  const [openingFloat, setOpeningFloat] = useState('0');
  const [openingNotes, setOpeningNotes] = useState('');
  const [openingBusy, setOpeningBusy] = useState(false);

  // Closing / handover form
  const [useDenomCalc, setUseDenomCalc] = useState(true);
  const [denoms, setDenoms] = useState<Record<string, string>>({
    '500': '',
    '200': '',
    '100': '',
    '50': '',
    '20': '',
    '10': '',
    '5': '',
    '2': '',
    '1': '',
    coins: '',
  });
  const [manualCountedCash, setManualCountedCash] = useState('');
  const [handedOverToName, setHandedOverToName] = useState('');
  const [varianceReason, setVarianceReason] = useState('');
  const [closingNotes, setClosingNotes] = useState('');
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [submitBusy, setSubmitBusy] = useState(false);

  // Team filters
  const [teamStart, setTeamStart] = useState(today);
  const [teamEnd, setTeamEnd] = useState(today);
  const [teamStatus, setTeamStatus] = useState('ALL');
  const [teamUser, setTeamUser] = useState('ALL');

  // Admin verify / reopen modals
  const [verifyTarget, setVerifyTarget] = useState<{
    session: CashDrawerSession;
    decision: 'VERIFIED' | 'VARIANCE_FLAGGED';
  } | null>(null);
  const [verifyNotes, setVerifyNotes] = useState('');
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [reopenTarget, setReopenTarget] = useState<CashDrawerSession | null>(null);
  const [reopenReason, setReopenReason] = useState('');
  const [reopenBusy, setReopenBusy] = useState(false);

  const loadCurrent = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await cashDrawerApi.getCurrent();
      setCurrent(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load cash drawer');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadTeam = useCallback(async () => {
    setTeamLoading(true);
    setError(null);
    try {
      const data = await cashDrawerApi.listSessions({
        startDate: teamStart,
        endDate: teamEnd,
        status: teamStatus,
        userId: teamUser,
      });
      setTeam(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load shift handovers');
    } finally {
      setTeamLoading(false);
    }
  }, [teamStart, teamEnd, teamStatus, teamUser]);

  useEffect(() => {
    void loadCurrent();
  }, [loadCurrent]);

  useEffect(() => {
    if (tab === 'team') void loadTeam();
  }, [tab, loadTeam]);

  const denomTotal = useMemo(() => {
    let sum = 0;
    for (const d of NOTE_DENOMS) {
      const count = Math.max(0, Math.floor(Number(denoms[String(d)] || 0) || 0));
      sum += d * count;
    }
    const coins = Math.max(0, Number(denoms.coins || 0) || 0);
    return Math.round((sum + coins + Number.EPSILON) * 100) / 100;
  }, [denoms]);

  const active = current?.activeSession || null;
  const expectedCash = active?.live?.expectedCash ?? active?.expectedCash ?? 0;
  const effectiveCountedCash = useDenomCalc ? denomTotal : Number(manualCountedCash || 0);
  const liveVariance = Math.round(((effectiveCountedCash || 0) - expectedCash + Number.EPSILON) * 100) / 100;
  const hasVariance = Math.abs(liveVariance) >= 0.01;

  const teamUsers = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of team?.sessions || []) {
      if (s.user?.id && s.user?.name) map.set(s.user.id, s.user.name);
    }
    return [...map.entries()].map(([id, name]) => ({ id, name }));
  }, [team]);

  const handleOpenShift = async (e: React.FormEvent) => {
    e.preventDefault();
    setOpeningBusy(true);
    setError(null);
    setNotice(null);
    try {
      const floatVal = Number(openingFloat || 0);
      if (!Number.isFinite(floatVal) || floatVal < 0) {
        throw new Error('Opening float must be 0 or greater');
      }
      await cashDrawerApi.open({
        openingFloat: floatVal,
        openingNotes: openingNotes.trim() || undefined,
      });
      setOpeningNotes('');
      setNotice('Shift opened. Cash, UPI, card collections and refunds are now being tracked.');
      await loadCurrent();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to open shift');
    } finally {
      setOpeningBusy(false);
    }
  };

  const handleSubmitHandover = async () => {
    if (!active) return;
    setSubmitBusy(true);
    setError(null);
    setNotice(null);
    try {
      const denomPayload = useDenomCalc
        ? Object.fromEntries(
            Object.entries(denoms).map(([k, v]) => [k, k === 'coins' ? Number(v || 0) || 0 : Math.floor(Number(v || 0) || 0)]),
          )
        : undefined;
      await cashDrawerApi.submit(active.id, {
        countedCash: effectiveCountedCash,
        denominations: denomPayload,
        varianceReason: varianceReason.trim() || undefined,
        closingNotes: closingNotes.trim() || undefined,
        handedOverToName: handedOverToName.trim() || undefined,
      });
      setShowSubmitConfirm(false);
      setVarianceReason('');
      setClosingNotes('');
      setHandedOverToName('');
      setManualCountedCash('');
      setDenoms({ '500': '', '200': '', '100': '', '50': '', '20': '', '10': '', '5': '', '2': '', '1': '', coins: '' });
      setNotice('Shift handover submitted and locked for review.');
      await loadCurrent();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit handover');
    } finally {
      setSubmitBusy(false);
    }
  };

  const handleVerifyConfirm = async () => {
    if (!verifyTarget) return;
    setVerifyBusy(true);
    setError(null);
    setNotice(null);
    try {
      await cashDrawerApi.verify(verifyTarget.session.id, {
        decision: verifyTarget.decision,
        notes: verifyNotes.trim() || undefined,
      });
      setNotice(
        verifyTarget.decision === 'VERIFIED'
          ? 'Shift handover marked as Verified.'
          : 'Shift handover flagged for variance follow-up.',
      );
      setVerifyTarget(null);
      setVerifyNotes('');
      await Promise.all([loadTeam(), loadCurrent()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to verify handover');
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleReopenConfirm = async () => {
    if (!reopenTarget) return;
    setReopenBusy(true);
    setError(null);
    setNotice(null);
    try {
      await cashDrawerApi.reopen(reopenTarget.id, { reason: reopenReason.trim() || undefined });
      setNotice('Shift handover reopened for correction.');
      setReopenTarget(null);
      setReopenReason('');
      await Promise.all([loadTeam(), loadCurrent()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reopen shift');
    } finally {
      setReopenBusy(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-4">
      <PageHeader
        title="Cash Drawer & Shift Handover"
        subtitle="Track opening float, real-time collections by mode, denomination counts, and end-of-day reconciliation."
        icon={<Wallet className="w-5 h-5 text-blue-600" />}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="btn-secondary text-sm"
              onClick={() => (tab === 'my' ? void loadCurrent() : void loadTeam())}
            >
              <RefreshCw className="w-4 h-4 mr-1.5" />
              Refresh
            </button>
            {current?.canViewAll && (
              <Link to="/reports/user-collection" className="btn-primary text-sm">
                <BarChart2 className="w-4 h-4 mr-1.5" />
                User-wise Collection Report
              </Link>
            )}
          </div>
        }
      />

      {current?.canViewAll && (
        <Tabs
          items={[
            { id: 'my', label: 'My Drawer / Handover' },
            { id: 'team', label: 'Team Handovers & Verification', icon: <Users className="w-4 h-4" /> },
          ]}
          value={tab}
          onChange={(v) => setTab(v as 'my' | 'team')}
        />
      )}

      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {loading && tab === 'my' ? (
        <div className="space-y-4">
          <CardSkeleton rows={3} />
          <CardSkeleton rows={5} />
        </div>
      ) : tab === 'my' && current ? (
        <div className="space-y-4">
          {/* Today quick summary strip */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="card p-3.5">
              <p className="text-[11px] font-medium uppercase tracking-wide text-gray-500">My Today Net</p>
              <p className="text-lg font-bold text-gray-900 mt-0.5">{money(current.todaySummary.netCollected)}</p>
              <p className="text-[11px] text-gray-500">{current.todaySummary.paymentCount} receipt(s)</p>
            </div>
            <div className="card p-3.5">
              <p className="text-[11px] font-medium uppercase tracking-wide text-gray-500 flex items-center gap-1">
                <Banknote className="w-3.5 h-3.5 text-emerald-600" /> Cash
              </p>
              <p className="text-lg font-bold text-emerald-700 mt-0.5">{money(current.todaySummary.byMethod.CASH)}</p>
              <p className="text-[11px] text-gray-500">Cash refund: {money(current.todaySummary.cashRefundTotal)}</p>
            </div>
            <div className="card p-3.5">
              <p className="text-[11px] font-medium uppercase tracking-wide text-gray-500 flex items-center gap-1">
                <Smartphone className="w-3.5 h-3.5 text-blue-600" /> UPI
              </p>
              <p className="text-lg font-bold text-blue-700 mt-0.5">{money(current.todaySummary.byMethod.UPI)}</p>
              <p className="text-[11px] text-gray-500">Digital direct</p>
            </div>
            <div className="card p-3.5">
              <p className="text-[11px] font-medium uppercase tracking-wide text-gray-500 flex items-center gap-1">
                <CreditCard className="w-3.5 h-3.5 text-indigo-600" /> Card / Other
              </p>
              <p className="text-lg font-bold text-indigo-700 mt-0.5">
                {money(
                  current.todaySummary.byMethod.CARD +
                    current.todaySummary.byMethod.NET_BANKING +
                    current.todaySummary.byMethod.WALLET +
                    current.todaySummary.byMethod.OTHER,
                )}
              </p>
              <p className="text-[11px] text-gray-500">Card + bank + wallet</p>
            </div>
            <div className="card p-3.5 col-span-2 lg:col-span-1">
              <p className="text-[11px] font-medium uppercase tracking-wide text-gray-500">Drawer Status</p>
              <div className="mt-1.5">
                {active ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border bg-blue-50 text-blue-700 border-blue-200">
                    <Clock className="w-3.5 h-3.5" /> Shift Open
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border bg-gray-100 text-gray-700 border-gray-200">
                    <Lock className="w-3.5 h-3.5" /> No Open Shift
                  </span>
                )}
              </div>
              {active && <p className="text-[11px] text-gray-500 mt-1">Since {fmtDateTime(active.openedAt)}</p>}
            </div>
          </div>

          {!active ? (
            /* Open Drawer Card */
            <form onSubmit={handleOpenShift} className="card p-5 max-w-2xl space-y-4">
              <div>
                <h2 className="text-base font-semibold text-gray-900">Start Your Cash Drawer Shift</h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Enter the opening cash float handed to you for {current.today}. Collections from this point onward will reconcile into this shift handover.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="openingFloat" className="label">Opening Cash Float (₹) *</label>
                  <input
                    id="openingFloat"
                    type="number"
                    min={0}
                    step="0.01"
                    className="input font-semibold"
                    value={openingFloat}
                    onChange={(e) => setOpeningFloat(e.target.value)}
                    placeholder="e.g. 2000"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="openingNotes" className="label">Opening Notes (optional)</label>
                  <input
                    id="openingNotes"
                    type="text"
                    className="input"
                    value={openingNotes}
                    onChange={(e) => setOpeningNotes(e.target.value)}
                    placeholder="e.g. Morning counter float received"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button type="submit" className="btn-primary" disabled={openingBusy}>
                  {openingBusy && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  Open Shift Drawer
                </button>
              </div>
            </form>
          ) : (
            /* Active Shift Reconciliation Workspace */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Left: Denomination Counter & Handover Form */}
              <div className="lg:col-span-7 card p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-gray-100">
                  <div>
                    <h2 className="text-sm font-semibold text-gray-900">End-of-Shift Cash Count &amp; Handover</h2>
                    <p className="text-xs text-gray-500">
                      Opened {fmtDateTime(active.openedAt)} · Opening float {money(active.openingFloat)}
                    </p>
                  </div>
                  <div className="flex rounded-lg border border-gray-200 p-0.5 bg-gray-50 text-xs">
                    <button
                      type="button"
                      onClick={() => setUseDenomCalc(true)}
                      className={`px-2.5 py-1 rounded-md font-medium ${useDenomCalc ? 'bg-white text-blue-700 shadow-sm' : 'text-gray-600'}`}
                    >
                      Notes Counter
                    </button>
                    <button
                      type="button"
                      onClick={() => setUseDenomCalc(false)}
                      className={`px-2.5 py-1 rounded-md font-medium ${!useDenomCalc ? 'bg-white text-blue-700 shadow-sm' : 'text-gray-600'}`}
                    >
                      Manual Total
                    </button>
                  </div>
                </div>

                {useDenomCalc ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {NOTE_DENOMS.map((d) => {
                      const count = Math.max(0, Math.floor(Number(denoms[String(d)] || 0) || 0));
                      return (
                        <div key={d} className="rounded-lg border border-gray-200 p-2 bg-slate-50/60">
                          <div className="flex items-center justify-between text-xs mb-1">
                            <span className="font-semibold text-gray-800">₹{d}</span>
                            <span className="text-gray-500 font-mono">{money(count * d)}</span>
                          </div>
                          <input
                            type="number"
                            min={0}
                            step={1}
                            className="input py-1 text-sm bg-white"
                            placeholder="0"
                            value={denoms[String(d)]}
                            onChange={(e) =>
                              setDenoms((prev) => ({ ...prev, [String(d)]: e.target.value }))
                            }
                          />
                        </div>
                      );
                    })}
                    <div className="rounded-lg border border-gray-200 p-2 bg-slate-50/60">
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-semibold text-gray-800">Loose Coins (₹)</span>
                      </div>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        className="input py-1 text-sm bg-white"
                        placeholder="0.00"
                        value={denoms.coins}
                        onChange={(e) => setDenoms((prev) => ({ ...prev, coins: e.target.value }))}
                      />
                    </div>
                  </div>
                ) : (
                  <div>
                    <label htmlFor="manualCountedCash" className="label">Total Physically Counted Cash (₹) *</label>
                    <input
                      id="manualCountedCash"
                      type="number"
                      min={0}
                      step="0.01"
                      className="input text-lg font-bold"
                      value={manualCountedCash}
                      onChange={(e) => setManualCountedCash(e.target.value)}
                      placeholder={String(expectedCash)}
                    />
                  </div>
                )}

                {/* Reconciliation Summary Strip */}
                <div className="grid grid-cols-3 gap-2.5 rounded-xl bg-slate-50 border border-slate-200 p-3">
                  <div>
                    <p className="text-[11px] text-gray-500">Expected Cash</p>
                    <p className="text-base font-bold text-gray-900">{money(expectedCash)}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-gray-500">Counted Cash</p>
                    <p className="text-base font-bold text-blue-700">{money(effectiveCountedCash)}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-gray-500">Variance</p>
                    <p
                      className={`text-base font-bold ${
                        !hasVariance
                          ? 'text-emerald-700'
                          : liveVariance < 0
                            ? 'text-red-600'
                            : 'text-amber-600'
                      }`}
                    >
                      {liveVariance > 0 ? '+' : ''}
                      {money(liveVariance)}
                    </p>
                  </div>
                </div>

                {hasVariance && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
                    <p className="text-xs font-medium text-amber-800 flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      {liveVariance < 0 ? 'Cash shortage detected.' : 'Cash overage detected.'} A reason is required before submitting.
                    </p>
                    <input
                      type="text"
                      className="input bg-white text-sm"
                      placeholder="Explain variance (e.g. change returned error, petty cash voucher #...)"
                      value={varianceReason}
                      onChange={(e) => setVarianceReason(e.target.value)}
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="handedOverTo" className="label">Handed Over To (optional)</label>
                    <input
                      id="handedOverTo"
                      type="text"
                      className="input text-sm"
                      placeholder="e.g. Manager / Next shift cashier"
                      value={handedOverToName}
                      onChange={(e) => setHandedOverToName(e.target.value)}
                    />
                  </div>
                  <div>
                    <label htmlFor="closingNotes" className="label">Closing Notes (optional)</label>
                    <input
                      id="closingNotes"
                      type="text"
                      className="input text-sm"
                      placeholder="Any shift handover remarks"
                      value={closingNotes}
                      onChange={(e) => setClosingNotes(e.target.value)}
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                  <button
                    type="button"
                    className="btn-primary"
                    disabled={hasVariance && !varianceReason.trim()}
                    onClick={() => setShowSubmitConfirm(true)}
                  >
                    <ShieldCheck className="w-4 h-4 mr-1.5" />
                    Submit Shift Handover
                  </button>
                </div>
              </div>

              {/* Right: Live System Breakdown & Receipts */}
              <div className="lg:col-span-5 space-y-4">
                <div className="card p-4 space-y-2.5 text-sm">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Shift Drawer Math
                  </h3>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Opening Float</span>
                    <span className="font-medium">{money(active.openingFloat)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">+ Cash Collected ({active.live?.byMethod.CASH ? 'CASH' : '0'})</span>
                    <span className="font-medium text-emerald-700">+ {money(active.live?.cashCollected)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">− Cash Refunds</span>
                    <span className="font-medium text-red-600">− {money(active.live?.cashRefundTotal)}</span>
                  </div>
                  {Boolean(active.live?.unlinkedRefundTotal) && (
                    <p className="text-[11px] text-amber-700 bg-amber-50 px-2 py-1 rounded">
                      Includes {money(active.live?.unlinkedRefundTotal)} unlinked refund(s) conservatively deducted from cash.
                    </p>
                  )}
                  <div className="flex justify-between pt-2 border-t border-gray-200 font-bold text-gray-900">
                    <span>Expected Cash in Drawer</span>
                    <span>{money(expectedCash)}</span>
                  </div>
                  <div className="pt-2 border-t border-gray-100 space-y-1 text-xs text-gray-600">
                    <div className="flex justify-between">
                      <span>UPI Collected</span>
                      <span className="font-medium">{money(active.live?.upiCollected)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Card Collected</span>
                      <span className="font-medium">{money(active.live?.cardCollected)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Other Digital Collected</span>
                      <span className="font-medium">{money(active.live?.otherCollected)}</span>
                    </div>
                    <div className="flex justify-between font-semibold text-gray-800 pt-1">
                      <span>Total Net (All Modes)</span>
                      <span>{money(active.live?.netCollected)}</span>
                    </div>
                  </div>
                </div>

                <div className="card p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Receipts in This Shift ({active.live?.paymentCount || 0})
                    </h3>
                  </div>
                  {!active.live?.payments.length ? (
                    <p className="text-xs text-gray-400 py-4 text-center">No payments recorded since shift opened.</p>
                  ) : (
                    <div className="max-h-64 overflow-y-auto divide-y divide-gray-100">
                      {active.live.payments.map((p) => (
                        <div key={p.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <p className="font-medium text-gray-900 truncate">{p.patientName}</p>
                            <p className="text-gray-500 truncate">
                              {p.invoiceNumber} · {p.method}
                            </p>
                          </div>
                          <span className="font-semibold text-gray-900 shrink-0">{money(p.amount)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* My Recent Handover History */}
          <div className="card overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-gray-900">My Recent Shift Handovers</h3>
            </div>
            {!current.recentSessions.length ? (
              <p className="text-sm text-gray-400 py-8 text-center">No shift handovers recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-xs text-gray-500 uppercase">
                    <tr>
                      <th className="px-4 py-2.5 text-left">Shift Date</th>
                      <th className="px-4 py-2.5 text-left">Status</th>
                      <th className="px-4 py-2.5 text-right">Float</th>
                      <th className="px-4 py-2.5 text-right">Expected Cash</th>
                      <th className="px-4 py-2.5 text-right">Counted Cash</th>
                      <th className="px-4 py-2.5 text-right">Variance</th>
                      <th className="px-4 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {current.recentSessions.map((s) => {
                      const badge = STATUS_BADGE[s.status];
                      const variance = s.variance ?? 0;
                      return (
                        <tr key={s.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-2.5">
                            <p className="font-medium text-gray-900">{s.shiftDate}</p>
                            <p className="text-[11px] text-gray-500">{fmtDateTime(s.openedAt)}</p>
                          </td>
                          <td className="px-4 py-2.5">
                            <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium border ${badge.cls}`}>
                              {badge.label}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 text-right">{money(s.openingFloat)}</td>
                          <td className="px-4 py-2.5 text-right">{s.expectedCash == null ? '—' : money(s.expectedCash)}</td>
                          <td className="px-4 py-2.5 text-right">{s.countedCash == null ? '—' : money(s.countedCash)}</td>
                          <td
                            className={`px-4 py-2.5 text-right font-semibold ${
                              s.variance == null
                                ? 'text-gray-400'
                                : Math.abs(variance) < 0.01
                                  ? 'text-emerald-700'
                                  : variance < 0
                                    ? 'text-red-600'
                                    : 'text-amber-600'
                            }`}
                          >
                            {s.variance == null ? '—' : `${variance > 0 ? '+' : ''}${money(variance)}`}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <Link
                              to={`/billing/cash-drawer/${s.id}/print`}
                              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-800"
                            >
                              <Printer className="w-3.5 h-3.5" /> Slip
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Team Handovers & Verification Tab */
        <div className="space-y-4">
          <div className="card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
            <div>
              <label className="label">From Date</label>
              <input type="date" className="input text-sm" value={teamStart} onChange={(e) => setTeamStart(e.target.value)} />
            </div>
            <div>
              <label className="label">To Date</label>
              <input type="date" className="input text-sm" value={teamEnd} onChange={(e) => setTeamEnd(e.target.value)} />
            </div>
            <div>
              <label className="label">Cashier</label>
              <select className="input text-sm" value={teamUser} onChange={(e) => setTeamUser(e.target.value)}>
                <option value="ALL">All users</option>
                {teamUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Status</label>
              <select className="input text-sm" value={teamStatus} onChange={(e) => setTeamStatus(e.target.value)}>
                <option value="ALL">All statuses</option>
                <option value="OPEN">Open</option>
                <option value="SUBMITTED">Pending Review</option>
                <option value="VERIFIED">Verified</option>
                <option value="VARIANCE_FLAGGED">Variance Flagged</option>
              </select>
            </div>
            <button type="button" className="btn-primary text-sm" onClick={() => void loadTeam()}>
              Apply Filter
            </button>
          </div>

          {team && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="card p-3.5">
                <p className="text-[11px] uppercase tracking-wide text-gray-500">Expected Cash</p>
                <p className="text-lg font-bold text-gray-900 mt-0.5">{money(team.summary.totalExpectedCash)}</p>
                <p className="text-[11px] text-gray-500">Opening float: {money(team.summary.totalOpeningFloat)}</p>
              </div>
              <div className="card p-3.5">
                <p className="text-[11px] uppercase tracking-wide text-gray-500">Counted Cash</p>
                <p className="text-lg font-bold text-blue-700 mt-0.5">{money(team.summary.totalCountedCash)}</p>
                <p className="text-[11px] text-gray-500">{team.summary.verifiedCount} verified</p>
              </div>
              <div className="card p-3.5">
                <p className="text-[11px] uppercase tracking-wide text-gray-500">Net Variance</p>
                <p
                  className={`text-lg font-bold mt-0.5 ${
                    Math.abs(team.summary.netVariance) < 0.01
                      ? 'text-emerald-700'
                      : team.summary.netVariance < 0
                        ? 'text-red-600'
                        : 'text-amber-600'
                  }`}
                >
                  {team.summary.netVariance > 0 ? '+' : ''}
                  {money(team.summary.netVariance)}
                </p>
                <p className="text-[11px] text-gray-500">{team.summary.flaggedCount} flagged</p>
              </div>
              <div className="card p-3.5">
                <p className="text-[11px] uppercase tracking-wide text-gray-500">Workflow Queue</p>
                <p className="text-lg font-bold text-amber-700 mt-0.5">{team.summary.pendingVerifyCount}</p>
                <p className="text-[11px] text-gray-500">
                  pending review · {team.summary.openCount} open now
                </p>
              </div>
            </div>
          )}

          <div className="card overflow-hidden">
            {teamLoading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
              </div>
            ) : !team?.sessions.length ? (
              <p className="text-sm text-gray-400 py-10 text-center">No cash drawer sessions match the selected filters.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-xs text-gray-500 uppercase">
                    <tr>
                      <th className="px-4 py-2.5 text-left">Cashier</th>
                      <th className="px-4 py-2.5 text-left">Shift</th>
                      <th className="px-4 py-2.5 text-left">Status</th>
                      <th className="px-4 py-2.5 text-right">Cash Col.</th>
                      <th className="px-4 py-2.5 text-right">UPI / Card</th>
                      <th className="px-4 py-2.5 text-right">Expected</th>
                      <th className="px-4 py-2.5 text-right">Counted</th>
                      <th className="px-4 py-2.5 text-right">Variance</th>
                      <th className="px-4 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {team.sessions.map((s) => {
                      const badge = STATUS_BADGE[s.status];
                      const variance = s.variance ?? 0;
                      const digital = (s.systemUpiCollected || 0) + (s.systemCardCollected || 0) + (s.systemOtherCollected || 0);
                      return (
                        <tr key={s.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-2.5">
                            <p className="font-medium text-gray-900">{s.user?.name || '—'}</p>
                            <p className="text-[11px] text-gray-500">{s.user?.staffType || s.user?.email || ''}</p>
                          </td>
                          <td className="px-4 py-2.5">
                            <p className="font-medium text-gray-900">{s.shiftDate}</p>
                            <p className="text-[11px] text-gray-500">
                              {s.handedOverToName ? `To: ${s.handedOverToName}` : fmtDateTime(s.openedAt)}
                            </p>
                          </td>
                          <td className="px-4 py-2.5">
                            <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium border ${badge.cls}`}>
                              {badge.label}
                            </span>
                            {s.varianceReason && (
                              <p className="text-[11px] text-amber-700 mt-1 max-w-[180px] truncate" title={s.varianceReason}>
                                {s.varianceReason}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-right">{money(s.systemCashCollected)}</td>
                          <td className="px-4 py-2.5 text-right">{money(digital)}</td>
                          <td className="px-4 py-2.5 text-right font-medium">{money(s.expectedCash)}</td>
                          <td className="px-4 py-2.5 text-right">{s.countedCash == null ? '—' : money(s.countedCash)}</td>
                          <td
                            className={`px-4 py-2.5 text-right font-semibold ${
                              s.variance == null
                                ? 'text-gray-400'
                                : Math.abs(variance) < 0.01
                                  ? 'text-emerald-700'
                                  : variance < 0
                                    ? 'text-red-600'
                                    : 'text-amber-600'
                            }`}
                          >
                            {s.variance == null ? '—' : `${variance > 0 ? '+' : ''}${money(variance)}`}
                          </td>
                          <td className="px-4 py-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <Link
                                to={`/billing/cash-drawer/${s.id}/print`}
                                className="text-xs font-medium text-blue-600 hover:text-blue-800 inline-flex items-center gap-1"
                              >
                                <Printer className="w-3.5 h-3.5" /> Slip
                              </Link>
                              {team.canVerify && s.status !== 'OPEN' && s.status !== 'VERIFIED' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setVerifyNotes('');
                                    setVerifyTarget({ session: s, decision: 'VERIFIED' });
                                  }}
                                  className="text-xs font-medium text-emerald-700 hover:text-emerald-900"
                                >
                                  Verify
                                </button>
                              )}
                              {team.canVerify && s.status === 'SUBMITTED' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setVerifyNotes(s.varianceReason || '');
                                    setVerifyTarget({ session: s, decision: 'VARIANCE_FLAGGED' });
                                  }}
                                  className="text-xs font-medium text-red-600 hover:text-red-800"
                                >
                                  Flag
                                </button>
                              )}
                              {team.canVerify && s.status !== 'OPEN' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReopenReason('');
                                    setReopenTarget(s);
                                  }}
                                  className="text-xs font-medium text-gray-600 hover:text-gray-900 inline-flex items-center gap-0.5"
                                  title="Reopen for correction"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Submit Handover Confirmation Modal */}
      {showSubmitConfirm && active && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="card max-w-md w-full p-5 space-y-4 shadow-xl">
            <div className="flex items-start justify-between">
              <h3 className="text-base font-semibold text-gray-900">Confirm Shift Handover</h3>
              <button type="button" onClick={() => setShowSubmitConfirm(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">Expected Cash</span>
                <span className="font-semibold">{money(expectedCash)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Counted Cash</span>
                <span className="font-semibold text-blue-700">{money(effectiveCountedCash)}</span>
              </div>
              <div className="flex justify-between pt-1 border-t border-slate-200">
                <span className="text-gray-600">Variance</span>
                <span className={`font-bold ${!hasVariance ? 'text-emerald-700' : liveVariance < 0 ? 'text-red-600' : 'text-amber-600'}`}>
                  {liveVariance > 0 ? '+' : ''}
                  {money(liveVariance)}
                </span>
              </div>
            </div>
            <p className="text-xs text-gray-500">
              Submitting locks this shift snapshot and sends it for Admin verification. Make sure all cash and receipts are counted.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-secondary text-sm" onClick={() => setShowSubmitConfirm(false)}>
                Cancel
              </button>
              <button type="button" className="btn-primary text-sm" disabled={submitBusy} onClick={() => void handleSubmitHandover()}>
                {submitBusy && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
                Confirm &amp; Submit
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Verify / Flag Modal */}
      {verifyTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="card max-w-md w-full p-5 space-y-4 shadow-xl">
            <div className="flex items-start justify-between">
              <h3 className="text-base font-semibold text-gray-900">
                {verifyTarget.decision === 'VERIFIED' ? 'Verify Shift Handover' : 'Flag Cash Variance'}
              </h3>
              <button type="button" onClick={() => setVerifyTarget(null)} className="text-gray-400 hover:text-gray-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-gray-600">
              Cashier: <strong>{verifyTarget.session.user?.name}</strong> · Shift {verifyTarget.session.shiftDate} · Variance{' '}
              <strong>{money(verifyTarget.session.variance)}</strong>
            </p>
            <div>
              <label className="label">Admin Notes (optional)</label>
              <textarea
                rows={3}
                className="input text-sm"
                placeholder="Verification remarks or follow-up instructions..."
                value={verifyNotes}
                onChange={(e) => setVerifyNotes(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-secondary text-sm" onClick={() => setVerifyTarget(null)}>
                Cancel
              </button>
              <button
                type="button"
                className={`text-sm px-4 py-2 rounded-lg font-medium text-white ${
                  verifyTarget.decision === 'VERIFIED'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-red-600 hover:bg-red-700'
                }`}
                disabled={verifyBusy}
                onClick={() => void handleVerifyConfirm()}
              >
                {verifyBusy && <Loader2 className="w-4 h-4 mr-1.5 animate-spin inline" />}
                {verifyTarget.decision === 'VERIFIED' ? 'Mark Verified' : 'Flag Variance'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Reopen Modal */}
      {reopenTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="card max-w-md w-full p-5 space-y-4 shadow-xl">
            <div className="flex items-start justify-between">
              <h3 className="text-base font-semibold text-gray-900">Reopen Shift Handover</h3>
              <button type="button" onClick={() => setReopenTarget(null)} className="text-gray-400 hover:text-gray-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-gray-600">
              Reopening allows <strong>{reopenTarget.user?.name}</strong> to recount cash and resubmit shift {reopenTarget.shiftDate}.
            </p>
            <div>
              <label className="label">Reason</label>
              <input
                type="text"
                className="input text-sm"
                placeholder="e.g. Denomination typo during handover"
                value={reopenReason}
                onChange={(e) => setReopenReason(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-secondary text-sm" onClick={() => setReopenTarget(null)}>
                Cancel
              </button>
              <button type="button" className="btn-primary text-sm" disabled={reopenBusy} onClick={() => void handleReopenConfirm()}>
                {reopenBusy && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
                Reopen Shift
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

